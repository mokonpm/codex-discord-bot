const DISCORD_MESSAGE_LIMIT = 2_000;
const SAFE_MESSAGE_LIMIT = 1_900;

export function splitMessage(text) {
  const normalized =
    String(text || "").trim() || "Codex finished without a final message.";
  const chunks = [];
  let remaining = normalized;

  while (remaining.length > SAFE_MESSAGE_LIMIT) {
    let splitAt = remaining.lastIndexOf("\n", SAFE_MESSAGE_LIMIT);
    if (splitAt < 500) splitAt = SAFE_MESSAGE_LIMIT;
    chunks.push(remaining.slice(0, splitAt));
    remaining = remaining.slice(splitAt).trimStart();
  }

  if (remaining) chunks.push(remaining);
  return chunks;
}

export function parsePositiveInteger(value, name) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new Error(`${name} must be a positive integer.`);
  }
  return parsed;
}

export const discordMessageLimit = DISCORD_MESSAGE_LIMIT;
