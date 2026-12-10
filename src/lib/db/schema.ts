import { integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  discordId: text("discord_id"),
});

export const choreRepeatValues = [
  "none",
  "daily",
  "weekly",
  "biweekly",
  "monthly",
] as const;

export type ChoreRepeat = (typeof choreRepeatValues)[number];

export const recipes = sqliteTable("recipes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  ingredients: text("ingredients").notNull(),
  effortScore: integer("effort_score").notNull(),
  instructions: text("instructions").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const chores = sqliteTable("chores", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  username: text("username").notNull(),
  repeat: text("repeat", { enum: choreRepeatValues }).notNull(),
  firstDate: text("first_date").notNull(),
  effortScore: integer("effort_score").notNull(),
  needsGoodWeather: integer("needs_good_weather").notNull().default(0),
  recipeId: integer("recipe_id").references(() => recipes.id, {
    onDelete: "set null",
  }),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const shoppingListItems = sqliteTable("shopping_list_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  recipeId: integer("recipe_id").references(() => recipes.id, {
    onDelete: "set null",
  }),
  mealDate: text("meal_date"),
  choreId: integer("chore_id").references(() => chores.id, {
    onDelete: "set null",
  }),
  checked: integer("checked").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

export const choreTemplates = sqliteTable("chore_templates", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull().unique(),
  effortScore: integer("effort_score").notNull(),
  needsGoodWeather: integer("needs_good_weather").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

export const choreCompletions = sqliteTable(
  "chore_completions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    choreId: integer("chore_id")
      .notNull()
      .references(() => chores.id, { onDelete: "cascade" }),
    completedDate: text("completed_date").notNull(),
    effortScore: integer("effort_score").notNull(),
  },
  (table) => [unique().on(table.choreId, table.completedDate)],
);

export const weeklyScores = sqliteTable(
  "weekly_scores",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    username: text("username").notNull(),
    weekStart: text("week_start").notNull(),
    weekEnd: text("week_end").notNull(),
    points: integer("points").notNull(),
    savedAt: text("saved_at").notNull(),
  },
  (table) => [unique().on(table.username, table.weekStart)],
);

export const activityWithValues = ["just_us", "friends", "family"] as const;
export type ActivityWith = (typeof activityWithValues)[number];

export const activitySettingValues = ["at_home", "outdoors"] as const;
export type ActivitySetting = (typeof activitySettingValues)[number];

export const activityTimeOfDayValues = ["day", "night"] as const;
export type ActivityTimeOfDay = (typeof activityTimeOfDayValues)[number];

export const activities = sqliteTable("activities", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  icon: text("icon").notNull().default("videogame"),
  date: text("date").notNull(),
  time: text("time"),
  setting: text("setting", { enum: activitySettingValues })
    .notNull()
    .default("at_home"),
  timeOfDay: text("time_of_day", { enum: activityTimeOfDayValues })
    .notNull()
    .default("night"),
  priceLevel: integer("price_level").notNull().default(2),
  withWhom: text("with_whom", { enum: activityWithValues }).notNull(),
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
});

export const eventCalendarValues = ["personal", "family", "household"] as const;
export type EventCalendar = (typeof eventCalendarValues)[number];

export const eventReminderValues = [
  "none",
  "15min",
  "1hour",
  "1day",
] as const;
export type EventReminder = (typeof eventReminderValues)[number];

export const events = sqliteTable("events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  date: text("date").notNull(),
  time: text("time"),
  calendar: text("calendar", { enum: eventCalendarValues }).notNull(),
  reminder: text("reminder", { enum: eventReminderValues })
    .notNull()
    .default("none"),
  createdAt: text("created_at").notNull(),
});

export const notes = sqliteTable("notes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  tags: text("tags"),
  createdAt: text("created_at").notNull(),
});

export const activityIdeaCategoryValues = [
  "at_home",
  "outdoor",
  "indoor",
  "food",
] as const;
export type ActivityIdeaCategory = (typeof activityIdeaCategoryValues)[number];

export const activityIdeas = sqliteTable("activity_ideas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  category: text("category", { enum: activityIdeaCategoryValues }).notNull(),
  atHome: integer("at_home").notNull().default(0),
  outdoors: integer("outdoors").notNull().default(0),
  day: integer("day").notNull().default(1),
  night: integer("night").notNull().default(1),
  needsGoodWeather: integer("needs_good_weather").notNull().default(0),
  priceLevel: integer("price_level").notNull(),
  icon: text("icon").notNull(),
  createdAt: text("created_at").notNull(),
});

/** Periodic climate snapshots for history charts (~5 min). Temps in tenths °C. */
export const climateReadings = sqliteTable(
  "climate_readings",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    unitId: text("unit_id").notNull(),
    /** UTC ISO timestamp, aligned to poll bucket for dedupe. */
    recordedAt: text("recorded_at").notNull(),
    indoorTemp: integer("indoor_temp"),
    outdoorTemp: integer("outdoor_temp"),
    targetTemp: integer("target_temp"),
    power: integer("power").notNull().default(0),
    mode: text("mode"),
    fan: text("fan"),
    energyKwh: integer("energy_kwh"),
    /** Observed compressor demand (0/1); null = not recorded. */
    compressorDemand: integer("compressor_demand"),
    /** Observed defrost flag (0/1); null = not recorded. */
    defrosting: integer("defrosting"),
  },
  (table) => [unique().on(table.unitId, table.recordedAt)],
);

export const climateTimerStatusValues = [
  "pending",
  "claimed",
  "completed",
  "failed",
  "cancelled",
] as const;

/** Server-side auto-off timers (absolute UTC expiry). */
export const climateTimers = sqliteTable("climate_timers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  unitId: text("unit_id").notNull(),
  expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at").notNull(),
  status: text("status", { enum: climateTimerStatusValues })
    .notNull()
    .default("pending"),
  lastError: text("last_error"),
  claimedAt: text("claimed_at"),
  completedAt: text("completed_at"),
  attemptCount: integer("attempt_count").notNull().default(0),
});

/** Single-row worker heartbeat for UI health. */
export const climateWorkerHealth = sqliteTable("climate_worker_health", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  lastSeenAt: text("last_seen_at").notNull(),
  lastHistoryAt: text("last_history_at"),
  lastTimerAt: text("last_timer_at"),
  lastScheduleAt: text("last_schedule_at"),
  lastAutomationAt: text("last_automation_at"),
  detail: text("detail"),
});

/**
 * Household climate presets (seeded defaults + custom).
 * roomsJson: ClimatePresetRoomSetting[]
 */
export const climatePresets = sqliteTable("climate_presets", {
  id: text("id").primaryKey(),
  kind: text("kind", { enum: ["default", "custom"] as const }).notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  icon: text("icon").notNull().default("Snowflake"),
  colorToken: text("color_token").notNull().default("lavender-light"),
  roomsJson: text("rooms_json").notNull().default("[]"),
  pinned: integer("pinned").notNull().default(0),
  pinOrder: integer("pin_order").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const climateScheduleActionValues = ["preset", "custom"] as const;
export const climateScheduleExecutionStatusValues = [
  "pending",
  "claimed",
  "completed",
  "failed",
  "skipped",
  "cancelled",
] as const;
export const climateScheduleActionKindValues = ["start", "end"] as const;
export const climateOverrideModeValues = [
  "until_next",
  "duration",
  "until_cleared",
] as const;

/**
 * Recurring climate schedules (Australia/Perth local times).
 * daysJson: number[] weekday 0=Sun … 6=Sat (JS getDay)
 * roomsJson: ClimatePresetRoomSetting[] when actionType=custom
 */
export const climateSchedules = sqliteTable("climate_schedules", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  enabled: integer("enabled").notNull().default(1),
  daysJson: text("days_json").notNull().default("[]"),
  startTime: text("start_time").notNull(),
  endTime: text("end_time"),
  actionType: text("action_type", {
    enum: climateScheduleActionValues,
  }).notNull(),
  presetId: text("preset_id"),
  roomsJson: text("rooms_json"),
  disabledReason: text("disabled_reason"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

/** Individual scheduled occurrences — unique occurrenceKey prevents duplicates. */
export const climateScheduleExecutions = sqliteTable(
  "climate_schedule_executions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    scheduleId: integer("schedule_id").notNull(),
    occurrenceKey: text("occurrence_key").notNull(),
    actionKind: text("action_kind", {
      enum: climateScheduleActionKindValues,
    }).notNull(),
    intendedAt: text("intended_at").notNull(),
    status: text("status", {
      enum: climateScheduleExecutionStatusValues,
    })
      .notNull()
      .default("pending"),
    claimedAt: text("claimed_at"),
    completedAt: text("completed_at"),
    attemptCount: integer("attempt_count").notNull().default(0),
    resultsJson: text("results_json"),
    lastError: text("last_error"),
    skipReason: text("skip_reason"),
    /** Parent start occurrence key for overnight end actions. */
    parentOccurrenceKey: text("parent_occurrence_key"),
  },
  (table) => [unique().on(table.occurrenceKey)],
);

/** Manual / preset overrides that suppress scheduled actions for a unit. */
export const climateManualOverrides = sqliteTable("climate_manual_overrides", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  unitId: text("unit_id").notNull().unique(),
  mode: text("mode", { enum: climateOverrideModeValues }).notNull(),
  untilAt: text("until_at"),
  createdAt: text("created_at").notNull(),
  source: text("source").notNull().default("manual"),
});

/** Last known Happy House command source per unit (best-effort attribution). */
export const climateCommandSources = sqliteTable("climate_command_sources", {
  unitId: text("unit_id").primaryKey(),
  source: text("source").notNull(),
  detail: text("detail"),
  at: text("at").notNull(),
});

export const climateAutomationTriggerValues = [
  "threshold",
  "adaptive_comfort",
  "weather_suggest",
  "weather_auto",
  "natural_cooling",
  "long_running",
] as const;

export const climateAutomationExecutionStatusValues = [
  "pending",
  "claimed",
  "completed",
  "failed",
  "skipped",
  "cancelled",
] as const;

/**
 * Household climate automations (disabled until explicitly enabled).
 * configJson: AutomationConfig
 */
export const climateAutomations = sqliteTable("climate_automations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  triggerType: text("trigger_type", {
    enum: climateAutomationTriggerValues,
  }).notNull(),
  configJson: text("config_json").notNull(),
  enabled: integer("enabled").notNull().default(0),
  priority: integer("priority").notNull().default(50),
  lastEvaluatedAt: text("last_evaluated_at"),
  lastTriggeredAt: text("last_triggered_at"),
  lastResult: text("last_result"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

/** Per-rule / per-unit hysteresis and planning state. */
export const climateAutomationState = sqliteTable(
  "climate_automation_state",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    automationId: integer("automation_id").notNull(),
    unitId: text("unit_id").notNull().default(""),
    armed: integer("armed").notNull().default(1),
    lastFireAt: text("last_fire_at"),
    plannedStartAt: text("planned_start_at"),
    committedStartAt: text("committed_start_at"),
    metaJson: text("meta_json"),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [unique().on(table.automationId, table.unitId)],
);

/** Automation evaluation / execution log with claim semantics. */
export const climateAutomationExecutions = sqliteTable(
  "climate_automation_executions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    automationId: integer("automation_id").notNull(),
    occurrenceKey: text("occurrence_key").notNull(),
    intendedAt: text("intended_at").notNull(),
    status: text("status", {
      enum: climateAutomationExecutionStatusValues,
    })
      .notNull()
      .default("pending"),
    decision: text("decision"),
    resultsJson: text("results_json"),
    lastError: text("last_error"),
    skipReason: text("skip_reason"),
    claimedAt: text("claimed_at"),
    completedAt: text("completed_at"),
    attemptCount: integer("attempt_count").notNull().default(0),
  },
  (table) => [unique().on(table.occurrenceKey)],
);

/**
 * Cross-process per-unit command lease (web / worker / bot).
 * Lease rows are short-lived; expired leases may be stolen.
 */
export const climateUnitLocks = sqliteTable("climate_unit_locks", {
  unitId: text("unit_id").primaryKey(),
  owner: text("owner").notNull(),
  purpose: text("purpose").notNull().default(""),
  leaseUntil: text("lease_until").notNull(),
  updatedAt: text("updated_at").notNull(),
});

/** Single-row Discord bot heartbeat for health checks. */
export const discordBotHealth = sqliteTable("discord_bot_health", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  lastSeenAt: text("last_seen_at").notNull(),
  detail: text("detail"),
});
