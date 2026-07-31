# Discord Codex Bridge

Use this Discord app's global slash commands to send tasks to the Codex CLI
running on your machine. The commands support guild and user installation and
Discord's `GUILD`, `BOT_DM`, and `PRIVATE_CHANNEL` interaction contexts:

```text
/ask prompt:build a settings page and run the tests
/ping
```

Where its bot user is installed in a server, the original mention interface is
also still available:

```text
@Codex build a settings page and run the tests
@Codex status
@Codex cancel
```

For normal requests, the bot shows Discord's typing indicator and replies with
the Codex answer only. Queue and process bookkeeping is not posted in chat.

This uses your local Codex CLI login. It does not require an OpenAI API key.
Your ChatGPT password is never given to the Discord bot.

## 1. Sign in to Codex

Install Codex if needed, then log in with the ChatGPT account that has Plus:

```bash
npm install -g @openai/codex
codex
```

Choose **Sign in with ChatGPT** and finish the browser login. Test it from the
project you want Codex to control:

```bash
codex exec --sandbox workspace-write "Reply with: Codex is ready"
```

## 2. Configure the Discord application

1. Open the [Discord Developer Portal](https://discord.com/developers/applications).
2. Create or select the application. On **General Information**, copy the
   **Application ID** for `DISCORD_APPLICATION_ID`.
3. Open **Bot**, create/reset its token, and enable **Message Content Intent**.
   The privileged intent is needed only for the existing mention-based command
   interface; slash commands do not need it.
4. Open **Installation**. Under **Installation Contexts**, enable both
   **User Install** and **Guild Install**.
5. Under **Install Link**, select **Discord Provided Link**.
6. Under **Default Install Settings**, configure:
   - **User Install:** `applications.commands`
   - **Guild Install:** `applications.commands` and `bot`
   - Bot permissions: **View Channels**, **Send Messages**, and
     **Read Message History**
7. Copy the Discord-provided link shown on the **Installation** page. Opening
   that link lets the installer choose a user or server installation where
   Discord permits it. No hand-built URL is required.
8. In Discord, enable Developer Mode, right-click your own account, and copy
   your user ID.

Do not grant **Administrator**. The existing bot does not require it. A user
installation exposes application commands in supported locations; it does not
add the bot account to every server, DM, or group DM. Mention commands require
the bot user and therefore remain limited to locations where that bot can read
messages.

Keep the bot token secret. Do not paste it into Discord or commit it to Git.

## 3. Configure and run

Install the dependency:

```bash
npm install
```

Copy the environment template:

```bash
cp .env.example .env
```

Edit `.env` and enter your Discord token and the absolute path of the project
Codex may control. `ALLOWED_USER_IDS` is optional:

```dotenv
DISCORD_TOKEN=your Discord bot token
DISCORD_APPLICATION_ID=your numeric Discord application ID
ALLOWED_USER_IDS=your numeric Discord user ID
CODEX_WORKSPACE=/absolute/path/to/your/project
```

Separate multiple allowed user IDs with commas. If `ALLOWED_USER_IDS` is
omitted or left blank, any user who can mention the bot can submit tasks.
If the bot process cannot find Codex, also set its full path, for example
`CODEX_BIN=/usr/bin/codex` (find it by running `command -v codex`).
`MAX_QUEUE_SIZE` may be set to a positive integer and defaults to `10`.

Then start the bot:

```bash
npm run deploy:commands
npm start
```

Run `npm run deploy:commands` whenever command definitions change. It bulk
registers the commands globally; it does not create guild-only development
commands. Global command availability can take time to propagate through
Discord. To restart an existing process, stop it with your process manager and
run `npm start` again (or use that manager's normal restart command).

All interaction replies and deferred replies are non-ephemeral. In a normal
one-to-one DM, a response is visible only to the DM participants because it is
a DM, not because Discord marked it ephemeral.

## Verification

Before deployment:

```bash
npm ci
npm run check
npm test
```

After deployment, verify:

- In a server channel, run `/ping` and a short `/ask` request. Confirm replies
  are public and the existing mention commands still work where the bot user is
  installed.
- In the app bot's one-to-one DM, run the same slash commands. Confirm the DM
  response is non-ephemeral.
- After installing the app to your user, open a DM with another user or a group
  DM and check the app's commands in the command picker. Run `/ping` and a short
  `/ask` request where Discord makes them available.
- Test a disallowed user if `ALLOWED_USER_IDS` is configured.
- Confirm a long Codex result is split into a public initial response and public
  follow-up messages.

The bot loads `.env` automatically. Values already present in the process
environment take precedence over values in the file.

The process must remain running. For an always-on bot, run it on a private
computer or server containing the repository and an authenticated Codex CLI.

## Safety

- If `ALLOWED_USER_IDS` is set, only those IDs can submit tasks. If it is
  omitted or blank, any user who can mention the bot can submit tasks.
- Codex is pinned to `CODEX_WORKSPACE`.
- Codex runs with the `workspace-write` sandbox.
- Requests run one at a time and additional requests are queued.
- Slash commands are acknowledged publicly while queued. Discord interaction
  tokens have a limited lifetime, so extremely long queue waits can prevent a
  later edit even though the local Codex job continues.
- Codex output is sent with Discord mentions disabled, preventing generated
  text from pinging users, roles, or everyone.
- Do not expose this bot publicly or use `danger-full-access`.
- Use a dedicated repository and commit or back up work before remote changes.

ChatGPT plan usage limits still apply. The `status` command reports the bridge's
local job state; it does not query a currently open Codex app conversation.
