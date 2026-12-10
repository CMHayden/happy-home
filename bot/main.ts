import {
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { getTodayDateString } from "../src/lib/date";
import { createLogger } from "../src/lib/logger";
import {
  markBotStopped,
  touchBotHealth,
} from "../src/lib/aircon/bot-health";
import { closeDatabase } from "../src/lib/db/client";
import {
  formatActivityPriceLevel,
  formatActivitySetting,
  formatActivityTimeOfDay,
} from "../src/lib/scheduled-activity-types";
import {
  friendlyError,
  getAirconStatus,
  isAirconConfigured,
  resolveAirconUnits,
  setAirconPreset,
  type AirconUnitStatus,
} from "./aircon";
import {
  addShoppingItem,
  findRecipe,
  getActivitiesForDate,
  getRecipes,
  getShoppingItems,
  getTodayChores,
  getUpcomingMeals,
  getUsernames,
  tickShoppingItem,
} from "./house";
import { startSundayChoreReminder } from "./sunday-reminder";

const log = createLogger("discord-bot");

const token = process.env.DISCORD_TOKEN!;
const clientId = process.env.DISCORD_CLIENT_ID!;
const guildId = process.env.DISCORD_GUILD_ID!;

const commands = [
  new SlashCommandBuilder()
    .setName("today")
    .setDescription("Today’s chores and activities"),
  new SlashCommandBuilder()
    .setName("chores")
    .setDescription("Chores due today")
    .addStringOption((option) =>
      option.setName("who").setDescription("Whose chores to show"),
    ),
  new SlashCommandBuilder()
    .setName("shopping")
    .setDescription("Household shopping list")
    .addSubcommand((sub) => sub.setName("list").setDescription("Show the list"))
    .addSubcommand((sub) =>
      sub
        .setName("add")
        .setDescription("Add something to buy")
        .addStringOption((option) =>
          option.setName("item").setDescription("What to buy").setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName("done")
        .setDescription("Tick an item off")
        .addStringOption((option) =>
          option.setName("item").setDescription("What you got").setRequired(true),
        ),
    ),
  new SlashCommandBuilder()
    .setName("meals")
    .setDescription("Upcoming dinners with a recipe"),
  new SlashCommandBuilder()
    .setName("recipes")
    .setDescription("Saved recipes")
    .addStringOption((option) =>
      option.setName("name").setDescription("Show one recipe by name"),
    ),
  new SlashCommandBuilder()
    .setName("activities")
    .setDescription("Activities planned for today"),
  new SlashCommandBuilder()
    .setName("temp")
    .setDescription("Aircon temperatures (office / bedroom)")
    .addStringOption((option) =>
      option
        .setName("room")
        .setDescription("Only one room")
        .addChoices(
          { name: "Office", value: "office" },
          { name: "Bedroom", value: "bedroom" },
        ),
    ),
  new SlashCommandBuilder()
    .setName("cooldown")
    .setDescription("Cool to 22°C, cool mode, fan high")
    .addStringOption((option) =>
      option
        .setName("room")
        .setDescription("Only one room")
        .addChoices(
          { name: "Office", value: "office" },
          { name: "Bedroom", value: "bedroom" },
        ),
    ),
  new SlashCommandBuilder()
    .setName("heatup")
    .setDescription("Heat to 23°C, heat mode, fan high")
    .addStringOption((option) =>
      option
        .setName("room")
        .setDescription("Only one room")
        .addChoices(
          { name: "Office", value: "office" },
          { name: "Bedroom", value: "bedroom" },
        ),
    ),
  new SlashCommandBuilder()
    .setName("usage")
    .setDescription("Aircon energy usage for this run")
    .addStringOption((option) =>
      option
        .setName("room")
        .setDescription("Only one room")
        .addChoices(
          { name: "Office", value: "office" },
          { name: "Bedroom", value: "bedroom" },
        ),
    ),
].map((command) => command.toJSON());

function houseEmbed(title: string, description?: string) {
  const embed = new EmbedBuilder().setColor(0xf4c95d).setTitle(title);
  if (description) embed.setDescription(description);
  return embed;
}

function formatChores(username?: string) {
  const chores = getTodayChores(username);
  if (chores.length === 0) {
    return username
      ? `No chores due today for **${username}**.`
      : "No chores due today.";
  }

  return chores
    .map((chore) => {
      const mark = chore.done ? "☑" : "☐";
      return `${mark} **${chore.title}** · ${chore.username} · EV ${chore.effortScore}`;
    })
    .join("\n");
}

function formatActivities() {
  const activities = getActivitiesForDate();
  if (activities.length === 0) return "Nothing planned yet.";

  return activities
    .map((activity) => {
      const bits = [
        activity.time,
        formatActivitySetting(activity.setting),
        formatActivityTimeOfDay(activity.timeOfDay),
        formatActivityPriceLevel(activity.priceLevel),
      ].filter(Boolean);
      return `• **${activity.title}** · ${bits.join(" · ")}`;
    })
    .join("\n");
}

async function handleToday(interaction: ChatInputCommandInteraction) {
  const today = getTodayDateString();
  const embed = houseEmbed(`Happy House · ${today}`)
    .addFields(
      { name: "Chores", value: formatChores() || "None" },
      { name: "Activities", value: formatActivities() },
    );

  await interaction.reply({ embeds: [embed] });
}

async function handleChores(interaction: ChatInputCommandInteraction) {
  const who = interaction.options.getString("who")?.trim();
  const names = getUsernames();
  if (who && !names.some((name) => name.toLowerCase() === who.toLowerCase())) {
    await interaction.reply({
      content: `Nobody named **${who}**. People: ${names.join(", ") || "none yet"}.`,
    });
    return;
  }

  const match = who
    ? names.find((name) => name.toLowerCase() === who.toLowerCase())
    : undefined;

  await interaction.reply({
    embeds: [houseEmbed("Chores today", formatChores(match))],
  });
}

async function handleShopping(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();

  if (sub === "add") {
    const item = interaction.options.getString("item", true);
    const result = addShoppingItem(item);
    if (!result.ok) {
      await interaction.reply({ content: result.error });
      return;
    }
    await interaction.reply({
      content: result.added
        ? `Added **${result.name}** to the shopping list.`
        : `**${result.name}** is already on the list.`,
    });
    return;
  }

  if (sub === "done") {
    const item = interaction.options.getString("item", true);
    const result = tickShoppingItem(item);
    if (!result.ok) {
      await interaction.reply({ content: result.error });
      return;
    }
    await interaction.reply({ content: `Ticked off **${result.name}**.` });
    return;
  }

  const items = getShoppingItems();
  const open = items.filter((item) => !item.checked);
  const done = items.filter((item) => item.checked);

  if (items.length === 0) {
    await interaction.reply({
      embeds: [
        houseEmbed(
          "Shopping list",
          "Nothing on the list. `/shopping add item: milk`",
        ),
      ],
    });
    return;
  }

  const embed = houseEmbed("Shopping list");
  if (open.length > 0) {
    embed.addFields({
      name: `To buy (${open.length})`,
      value: open
        .map((item) => `☐ ${item.name}${item.mealDate ? ` · ${item.mealDate}` : ""}`)
        .join("\n"),
    });
  }
  if (done.length > 0) {
    embed.addFields({
      name: "Got it",
      value: done.map((item) => `☑ ${item.name}`).join("\n").slice(0, 1024),
    });
  }

  await interaction.reply({ embeds: [embed] });
}

async function handleMeals(interaction: ChatInputCommandInteraction) {
  const meals = getUpcomingMeals();
  if (meals.length === 0) {
    await interaction.reply({
      embeds: [
        houseEmbed(
          "Upcoming meals",
          "No dinners with a recipe in the next week.",
        ),
      ],
    });
    return;
  }

  await interaction.reply({
    embeds: [
      houseEmbed(
        "Upcoming meals",
        meals
          .map((meal) => `• **${meal.recipeTitle}** · ${meal.mealDate} · ${meal.username}`)
          .join("\n"),
      ),
    ],
  });
}

async function handleRecipes(interaction: ChatInputCommandInteraction) {
  const name = interaction.options.getString("name");
  if (!name) {
    const recipes = getRecipes();
    await interaction.reply({
      embeds: [
        houseEmbed(
          "Recipes",
          recipes.length === 0
            ? "No recipes yet. Add some in the app under More → Recipes."
            : recipes
                .map((recipe) => `• **${recipe.title}** · EV ${recipe.effortScore}`)
                .join("\n"),
        ),
      ],
    });
    return;
  }

  const recipe = findRecipe(name);
  if (!recipe) {
    await interaction.reply({ content: `No recipe matching “${name}”.` });
    return;
  }

  const embed = houseEmbed(recipe.title)
    .addFields(
      { name: "Effort", value: String(recipe.effortScore), inline: true },
      {
        name: "Ingredients",
        value: recipe.ingredients.map((item) => `• ${item}`).join("\n") || "—",
      },
    );

  const steps = recipe.instructions.slice(0, 1000);
  embed.addFields({
    name: "How to make it",
    value: steps + (recipe.instructions.length > 1000 ? "…" : ""),
  });

  await interaction.reply({ embeds: [embed] });
}

async function handleActivities(interaction: ChatInputCommandInteraction) {
  await interaction.reply({
    embeds: [houseEmbed("Today’s activities", formatActivities())],
  });
}

function formatTempValue(value: number | null) {
  if (value == null) return "—";
  return Number.isInteger(value) ? `${value}°` : `${value.toFixed(1)}°`;
}

function formatTempLine(unit: AirconUnitStatus) {
  if (!unit.online) {
    return `**${unit.name}** · offline${unit.error ? ` (${unit.error})` : ""}`;
  }
  return (
    `**${unit.name}** · inside ${formatTempValue(unit.indoorTemp)}` +
    ` · outside ${formatTempValue(unit.outdoorTemp)}` +
    ` · ${unit.power ? `on · ${unit.mode} ${formatTempValue(unit.targetTemp)}` : "standby"}`
  );
}

function formatUsageLine(unit: AirconUnitStatus) {
  if (!unit.online) {
    return `**${unit.name}** · offline${unit.error ? ` (${unit.error})` : ""}`;
  }
  const kwh =
    unit.energyKwh == null
      ? "—"
      : `${unit.energyKwh.toFixed(2)} kWh this run`;
  return `**${unit.name}** · ${kwh}${unit.power ? " · running" : " · standby"}`;
}

async function handleTemp(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply();
  if (!isAirconConfigured()) {
    await interaction.editReply({
      content: "Aircons aren’t configured yet (set AIRCON_*_HOST in .env.local).",
    });
    return;
  }

  const room = interaction.options.getString("room");
  const resolved = resolveAirconUnits(room);
  if (!resolved.ok) {
    await interaction.editReply({ content: resolved.error });
    return;
  }

  const selected = await Promise.all(
    resolved.units.map((unit) =>
      getAirconStatus(unit.id, { bypassCache: true }),
    ),
  );

  await interaction.editReply({
    embeds: [
      houseEmbed(
        room ? `Temp · ${selected[0]?.name ?? room}` : "Temperatures",
        selected.map(formatTempLine).join("\n") || "No units found.",
      ),
    ],
  });
}

async function applyClimatePreset(
  interaction: ChatInputCommandInteraction,
  label: string,
  preset: { targetTemp: number; mode: "cool" | "heat"; fan: "high" },
) {
  await interaction.deferReply();
  if (!isAirconConfigured()) {
    await interaction.editReply({
      content: "Aircons aren’t configured yet (set AIRCON_*_HOST in .env.local).",
    });
    return;
  }

  const room = interaction.options.getString("room");
  const resolved = resolveAirconUnits(room);
  if (!resolved.ok) {
    await interaction.editReply({ content: resolved.error });
    return;
  }

  const results: string[] = [];
  for (const unit of resolved.units) {
    try {
      const status = await setAirconPreset(unit.id, preset);
      results.push(
        `**${status.name}** · ${status.mode} ${formatTempValue(status.targetTemp)} · fan ${status.fan}`,
      );
    } catch (error) {
      results.push(`**${unit.name}** · failed: ${friendlyError(error)}`);
    }
  }

  await interaction.editReply({
    embeds: [houseEmbed(label, results.join("\n"))],
  });
}

async function handleCooldown(interaction: ChatInputCommandInteraction) {
  await applyClimatePreset(interaction, "Cooldown", {
    targetTemp: 22,
    mode: "cool",
    fan: "high",
  });
}

async function handleHeatup(interaction: ChatInputCommandInteraction) {
  await applyClimatePreset(interaction, "Heat up", {
    targetTemp: 23,
    mode: "heat",
    fan: "high",
  });
}

async function handleUsage(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply();
  if (!isAirconConfigured()) {
    await interaction.editReply({
      content: "Aircons aren’t configured yet (set AIRCON_*_HOST in .env.local).",
    });
    return;
  }

  const room = interaction.options.getString("room");
  const resolved = resolveAirconUnits(room);
  if (!resolved.ok) {
    await interaction.editReply({ content: resolved.error });
    return;
  }

  const selected = await Promise.all(
    resolved.units.map((unit) =>
      getAirconStatus(unit.id, { bypassCache: true }),
    ),
  );

  await interaction.editReply({
    embeds: [
      houseEmbed(
        room ? `Usage · ${selected[0]?.name ?? room}` : "Aircon usage",
        selected.map(formatUsageLine).join("\n") || "No units found.",
      ),
    ],
  });
}

async function registerCommands() {
  if (!token || !clientId || !guildId) {
    throw new Error(
      "Set DISCORD_TOKEN, DISCORD_CLIENT_ID, and DISCORD_GUILD_ID in .env.local",
    );
  }

  const rest = new REST({ version: "10" }).setToken(token);
  await rest.put(Routes.applicationGuildCommands(clientId, guildId), {
    body: commands,
  });
  await rest.put(Routes.applicationCommands(clientId), { body: [] });
  console.log(`Registered commands for house server ${guildId} only`);
}

function isAllowedGuild(id: string | null) {
  return Boolean(guildId && id === guildId);
}

async function leaveUnauthorizedGuilds(client: Client) {
  for (const guild of client.guilds.cache.values()) {
    if (isAllowedGuild(guild.id)) continue;
    console.warn(`Leaving unauthorized server: ${guild.name} (${guild.id})`);
    await guild.leave();
  }
}

async function main() {
  await registerCommands();

  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  const heartbeatMs = Number(process.env.DISCORD_BOT_HEARTBEAT_MS ?? 30_000);
  let heartbeat: NodeJS.Timeout | null = null;

  const shutdown = async (signal: string) => {
    log.info("shutdown_begin", { signal });
    if (heartbeat) clearInterval(heartbeat);
    try {
      markBotStopped(signal);
    } catch (error) {
      log.warn("shutdown_health_failed", error);
    }
    try {
      client.destroy();
    } catch (error) {
      log.warn("discord_destroy_failed", error);
    }
    closeDatabase();
    log.info("shutdown_complete");
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  client.once("clientReady", async () => {
    log.info("signed_in", { tag: client.user?.tag ?? null });
    touchBotHealth("ready");
    heartbeat = setInterval(() => {
      try {
        touchBotHealth("ok");
      } catch (error) {
        log.error("heartbeat_failed", error);
      }
    }, heartbeatMs);
    await leaveUnauthorizedGuilds(client);
    startSundayChoreReminder();
  });

  client.on("guildCreate", async (guild) => {
    if (isAllowedGuild(guild.id)) return;
    log.warn("blocked_invite", { name: guild.name, id: guild.id });
    await guild.leave();
  });

  client.on("interactionCreate", async (interaction) => {
    if (!interaction.isChatInputCommand()) return;
    if (!isAllowedGuild(interaction.guildId)) {
      if (interaction.isRepliable()) {
        await interaction.reply({
          content: "This bot only works in the Happy House server.",
          ephemeral: true,
        });
      }
      return;
    }

    try {
      switch (interaction.commandName) {
        case "today":
          await handleToday(interaction);
          break;
        case "chores":
          await handleChores(interaction);
          break;
        case "shopping":
          await handleShopping(interaction);
          break;
        case "meals":
          await handleMeals(interaction);
          break;
        case "recipes":
          await handleRecipes(interaction);
          break;
        case "activities":
          await handleActivities(interaction);
          break;
        case "temp":
          await handleTemp(interaction);
          break;
        case "cooldown":
          await handleCooldown(interaction);
          break;
        case "heatup":
          await handleHeatup(interaction);
          break;
        case "usage":
          await handleUsage(interaction);
          break;
        default:
          await interaction.reply({ content: "Unknown command." });
      }
    } catch (error) {
      log.error("command_failed", error);
      const message = "Something went wrong talking to Happy House.";
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp({ content: message });
      } else {
        await interaction.reply({ content: message });
      }
    }
  });

  await client.login(token);
}

void main();
