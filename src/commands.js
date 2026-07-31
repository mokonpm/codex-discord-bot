import {
  ApplicationIntegrationType,
  InteractionContextType,
  SlashCommandBuilder,
} from "discord.js";

const allInstallTypes = [
  ApplicationIntegrationType.GuildInstall,
  ApplicationIntegrationType.UserInstall,
];
const allInteractionContexts = [
  InteractionContextType.Guild,
  InteractionContextType.BotDM,
  InteractionContextType.PrivateChannel,
];

function availableEverywhere(command) {
  return command
    .setIntegrationTypes(allInstallTypes)
    .setContexts(allInteractionContexts);
}

export const commands = [
  availableEverywhere(
    new SlashCommandBuilder()
      .setName("ask")
      .setDescription("Send a task to the Codex bridge.")
      .addStringOption((option) =>
        option
          .setName("prompt")
          .setDescription("The task for Codex to perform.")
          .setRequired(true)
          .setMaxLength(4_000),
      ),
  ),
  availableEverywhere(
    new SlashCommandBuilder()
      .setName("ping")
      .setDescription("Check whether the bot is online and measure its latency."),
  ),
];

export const commandData = commands.map((command) => command.toJSON());
