# Discord Codex Bridge

Mention a private Discord bot to send a task to the Codex CLI running on your
machine:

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

## 2. Create the Discord bot

1. Open the [Discord Developer Portal](https://discord.com/developers/applications).
2. Create an application, open **Bot**, and create/reset its token.
3. Enable **Message Content Intent** on the Bot page.
4. In **OAuth2 > URL Generator**, select `bot`, then grant:
   `View Channels`, `Send Messages`, and `Read Message History`.
5. Open the generated URL and add the bot to your server.
6. In Discord, enable Developer Mode, right-click your own account, and copy
   your user ID.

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
npm start
```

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
- Codex output is sent with Discord mentions disabled, preventing generated
  text from pinging users, roles, or everyone.
- Do not expose this bot publicly or use `danger-full-access`.
- Use a dedicated repository and commit or back up work before remote changes.

ChatGPT plan usage limits still apply. The `status` command reports the bridge's
local job state; it does not query a currently open Codex app conversation.
