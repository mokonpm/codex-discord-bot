import { REST, Routes } from "discord.js";
import { loadEnvFile } from "node:process";
import { commandData } from "../src/commands.js";

try {
  loadEnvFile();
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
}

const token = process.env.DISCORD_TOKEN;
const applicationId = process.env.DISCORD_APPLICATION_ID;

if (!token) throw new Error("DISCORD_TOKEN is required.");
if (!applicationId || !/^\d+$/.test(applicationId)) {
  throw new Error("DISCORD_APPLICATION_ID must be the application's numeric ID.");
}

const rest = new REST({ version: "10" }).setToken(token);

console.log(`Deploying ${commandData.length} global application commands...`);
await rest.put(Routes.applicationCommands(applicationId), {
  body: commandData,
});
console.log("Global application commands deployed.");
