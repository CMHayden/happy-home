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
