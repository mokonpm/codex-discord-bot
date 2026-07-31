import assert from "node:assert/strict";
import test from "node:test";
import {
  ApplicationIntegrationType,
  InteractionContextType,
} from "discord.js";
import { commandData } from "../src/commands.js";

test("all commands support guild and user installation", () => {
  for (const command of commandData) {
    assert.deepEqual(command.integration_types, [
      ApplicationIntegrationType.GuildInstall,
      ApplicationIntegrationType.UserInstall,
    ]);
  }
});

test("all commands support guild, bot DM, and private channel contexts", () => {
  for (const command of commandData) {
    assert.deepEqual(command.contexts, [
      InteractionContextType.Guild,
      InteractionContextType.BotDM,
      InteractionContextType.PrivateChannel,
    ]);
    assert.equal(command.dm_permission, undefined);
    assert.equal(JSON.stringify(command).includes("dm_permission"), false);
  }
});
