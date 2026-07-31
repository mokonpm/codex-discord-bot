import { Client, GatewayIntentBits, Partials } from "discord.js";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { loadEnvFile } from "node:process";
import { parsePositiveInteger, splitMessage } from "./message.js";

try {
  loadEnvFile();
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}

const token = process.env.DISCORD_TOKEN;
const workspace = process.env.CODEX_WORKSPACE;
const codexBin =
  process.env.CODEX_BIN ||
  ["/usr/bin/codex", "/usr/local/bin/codex"].find(existsSync) ||
  "codex";
const maxQueueSize = parsePositiveInteger(
  process.env.MAX_QUEUE_SIZE || "10",
  "MAX_QUEUE_SIZE",
);
const allowedUsers = new Set(
  (process.env.ALLOWED_USER_IDS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean),
);

if (!token) throw new Error("DISCORD_TOKEN is required.");
if (!workspace || !path.isAbsolute(workspace)) {
  throw new Error("CODEX_WORKSPACE must be an absolute path.");
}
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel],
});

const queue = [];
let activeJob = null;
let lastJob = null;
let nextJobId = 1;

function elapsed(startedAt) {
  const seconds = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
}

function cleanPrompt(message) {
  return message.content
    .replace(new RegExp(`<@!?${client.user.id}>`, "g"), "")
    .trim();
}

async function sendLong(message, text) {
  for (const [index, content] of splitMessage(text).entries()) {
    const payload = {
      content,
      allowedMentions: { parse: [], repliedUser: false },
    };
    if (index === 0) {
      await message.reply(payload);
    } else {
      await message.channel.send(payload);
    }
  }
}

function messageResponder(message) {
  return {
    async start() {
      await message.channel.sendTyping();
      return setInterval(() => void message.channel.sendTyping(), 8_000);
    },
    async send(text) {
      await sendLong(message, text);
    },
  };
}

function interactionResponder(interaction) {
  return {
    async start() {
      if (!interaction.deferred && !interaction.replied) {
        await interaction.deferReply();
      }
      return null;
    },
    async send(text) {
      const chunks = splitMessage(text);
      const payload = (content) => ({
        content,
        allowedMentions: { parse: [] },
      });

      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(payload(chunks[0]));
      } else {
        await interaction.reply(payload(chunks[0]));
      }
      for (const content of chunks.slice(1)) {
        await interaction.followUp(payload(content));
      }
    },
  };
}

function statusText() {
  const lines = [];
  if (activeJob) {
    lines.push(
      `Running job #${activeJob.id} for ${elapsed(activeJob.startedAt)}: ${activeJob.prompt.slice(0, 120)}`,
    );
  } else {
    lines.push("Codex is idle.");
  }
  lines.push(`${queue.length} job(s) queued.`);
  if (lastJob) {
    lines.push(
      `Last job #${lastJob.id}: ${lastJob.state} after ${lastJob.duration}.`,
    );
  }
  return lines.join("\n");
}

async function runNext() {
  if (activeJob || queue.length === 0) return;

  const job = queue.shift();
  activeJob = { ...job, startedAt: Date.now(), child: null };
  let typingTimer = null;
  try {
    typingTimer = await job.responder.start();
  } catch (error) {
    console.error("Could not acknowledge a queued job:", error);
    activeJob = null;
    void runNext();
    return;
  }

  const tempDir = await mkdtemp(path.join(tmpdir(), "discord-codex-"));
  const finalOutput = path.join(tempDir, "final.txt");
  const args = [
    "exec",
    "--color",
    "never",
    "--sandbox",
    "workspace-write",
    "--skip-git-repo-check",
    "-C",
    workspace,
    "-o",
    finalOutput,
    job.prompt,
  ];

  const child = spawn(codexBin, args, {
    cwd: workspace,
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  activeJob.child = child;

  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr = (stderr + chunk.toString()).slice(-6000);
  });

  child.on("error", async (error) => {
    if (typingTimer) clearInterval(typingTimer);
    lastJob = {
      id: job.id,
      state: "failed to start",
      duration: elapsed(activeJob.startedAt),
    };
    activeJob = null;
    const detail =
      error?.code === "ENOENT"
        ? "I can't find the Codex command. Set `CODEX_BIN` in `.env` to its full path, then restart me."
        : "I couldn't start Codex. Check the bot logs and try again.";
    await job.responder.send(detail).catch((replyError) => {
      console.error("Could not send the start failure response:", replyError);
    });
    await rm(tempDir, { recursive: true, force: true });
    void runNext();
  });

  child.on("close", async (code, signal) => {
    if (!activeJob || activeJob.id !== job.id) return;
    if (typingTimer) clearInterval(typingTimer);
    const duration = elapsed(activeJob.startedAt);
    const wasCancelled = activeJob.cancelRequested;
    activeJob = null;

    let answer = "";
    if (code === 0) {
      try {
        answer = await readFile(finalOutput, "utf8");
      } catch {
        answer = "";
      }
    } else if (!wasCancelled) {
      console.error(`Codex request failed (${code ?? signal}):\n${stderr.trim()}`);
    }

    const state = wasCancelled
      ? "cancelled"
      : code === 0
        ? "completed"
        : `failed (exit ${code ?? signal})`;
    lastJob = { id: job.id, state, duration };

    if (answer) {
      await job.responder.send(answer);
    } else if (wasCancelled) {
      await job.responder.send("Cancelled.");
    } else if (code === 0) {
      await job.responder.send("Done.");
    } else {
      await job.responder.send(
        "I couldn't complete that. Check the bot logs and try again.",
      );
    }
    await rm(tempDir, { recursive: true, force: true });
    void runNext();
  });
}

client.on("messageCreate", async (message) => {
  if (message.author.bot || !client.user) return;
  if (!message.mentions.users.has(client.user.id)) return;

  if (allowedUsers.size > 0 && !allowedUsers.has(message.author.id)) {
    await message.reply("You are not allowed to control this Codex bot.");
    return;
  }

  const prompt = cleanPrompt(message);
  if (!prompt) {
    await message.reply(
      "Mention me with a task, or use `status`, `cancel`, or `help`.",
    );
    return;
  }

  const command = prompt.toLowerCase();
  if (command === "status") {
    await message.reply(statusText());
    return;
  }
  if (command === "help") {
    await message.reply(
      "Mention me followed by any Codex request. Commands: `status`, `cancel`, `help`.",
    );
    return;
  }
  if (command === "cancel") {
    if (!activeJob?.child) {
      await message.reply("There is no running job to cancel.");
      return;
    }
    activeJob.cancelRequested = true;
    activeJob.child.kill("SIGTERM");
    await message.reply(`Cancelling job #${activeJob.id}.`);
    return;
  }
  if (queue.length >= maxQueueSize) {
    await message.reply("The Codex queue is full. Try again later.");
    return;
  }

  const job = {
    id: nextJobId++,
    prompt,
    responder: messageResponder(message),
  };
  queue.push(job);
  void runNext();
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  try {
    if (allowedUsers.size > 0 && !allowedUsers.has(interaction.user.id)) {
      await interaction.reply("You are not allowed to control this Codex bot.");
      return;
    }

    if (interaction.commandName === "ping") {
      const startedAt = Date.now();
      await interaction.reply("Pong!");
      await interaction.editReply(
        `Pong! ${Date.now() - startedAt}ms response time, ${client.ws.ping}ms gateway latency.`,
      );
      return;
    }

    if (interaction.commandName === "ask") {
      if (queue.length >= maxQueueSize) {
        await interaction.reply("The Codex queue is full. Try again later.");
        return;
      }
      const prompt = interaction.options.getString("prompt", true).trim();
      // Acknowledge immediately, even when another job is ahead in the queue.
      // Omitting response flags keeps this deferred response public.
      await interaction.deferReply();
      const job = {
        id: nextJobId++,
        prompt,
        responder: interactionResponder(interaction),
      };
      queue.push(job);
      void runNext();
      return;
    }
  } catch (error) {
    console.error(`Failed to handle /${interaction.commandName}:`, error);
    const message = "I couldn't handle that command. Check the bot logs and try again.";
    try {
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(message);
      } else {
        await interaction.reply(message);
      }
    } catch (replyError) {
      console.error("Could not send the interaction error response:", replyError);
    }
  }
});

client.once("clientReady", () => {
  console.log(`Logged in as ${client.user.tag}`);
  console.log(`Codex workspace: ${workspace}`);
});

client.login(token);
