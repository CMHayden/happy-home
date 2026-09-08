import fs from "node:fs";
import path from "node:path";
import { postHouseMessage } from "@/lib/discord-notify";
import { getDiscordIdForUsername } from "@/lib/users";

const STATE_PATH = path.resolve(process.cwd(), "data/discord-all-chores-done.txt");

function alreadyAnnounced(key: string) {
  try {
    return fs.readFileSync(STATE_PATH, "utf8").split("\n").includes(key);
  } catch {
    return false;
  }
}

function markAnnounced(key: string) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.appendFileSync(STATE_PATH, `${key}\n`, "utf8");
}

function mentionFor(username: string) {
  const discordId = getDiscordIdForUsername(username);
  return {
    label: discordId ? `<@${discordId}>` : `**${username}**`,
    mentionUserIds: discordId ? [discordId] : [],
  };
}

export async function announceAllChoresDone(options: {
  username: string;
  date: string;
  choreCount: number;
  xpGained: number;
  level: number;
  isToday?: boolean;
}) {
  const key = `${options.date}:${options.username.toLowerCase()}`;
  if (alreadyAnnounced(key)) return;

  const choreWord = options.choreCount === 1 ? "chore" : "chores";
  const when = options.isToday === false ? `chores for ${options.date}` : "today's chores";
  const { label, mentionUserIds } = mentionFor(options.username);
  const sent = await postHouseMessage({
    content: `✅ ${label} cleared ${when} (${options.choreCount} ${choreWord}) — **+${options.xpGained} XP** · Level ${options.level}`,
    mentionUserIds,
  });

  if (sent) markAnnounced(key);
}

export async function announceLevelUp(options: {
  username: string;
  fromLevel: number;
  toLevel: number;
  xp: number;
}) {
  const jumped = options.toLevel - options.fromLevel;
  const title =
    jumped > 1
      ? `Level ${options.fromLevel} → ${options.toLevel}`
      : `Level ${options.toLevel}`;
  const { label, mentionUserIds } = mentionFor(options.username);

  await postHouseMessage({
    content: `🎉 ${label} leveled up!`,
    mentionUserIds,
    embeds: [
      {
        title,
        description: `Now **Level ${options.toLevel}** · ${options.xp} XP total`,
        color: 0xf4c95d,
      },
    ],
  });
}
