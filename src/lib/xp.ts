const XP_BY_EV: Record<number, number> = {
  1: 10,
  2: 20,
  3: 35,
  4: 55,
  5: 80,
  6: 120,
};

export function xpForEffort(effortScore: number) {
  const ev = Math.min(6, Math.max(1, Math.round(effortScore)));
  return XP_BY_EV[ev] ?? XP_BY_EV[1];
}

export function totalXpForLevel(level: number) {
  if (level <= 1) return 0;
  return Math.round(100 * Math.pow(level - 1, 1.6));
}

export type XpProgress = {
  level: number;
  xp: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progress: number;
};

export function levelFromXp(xp: number): XpProgress {
  const total = Math.max(0, Math.floor(xp));
  let level = 1;

  while (level < 200 && totalXpForLevel(level + 1) <= total) {
    level += 1;
  }

  const currentFloor = totalXpForLevel(level);
  const nextFloor = totalXpForLevel(level + 1);
  const xpIntoLevel = total - currentFloor;
  const xpForNextLevel = Math.max(1, nextFloor - currentFloor);

  return {
    level,
    xp: total,
    xpIntoLevel,
    xpForNextLevel,
    progress: Math.min(1, xpIntoLevel / xpForNextLevel),
  };
}

export function xpRemainingToNextLevel(progress: Pick<XpProgress, "xpIntoLevel" | "xpForNextLevel">) {
  return Math.max(0, progress.xpForNextLevel - progress.xpIntoLevel);
}

export function sumXp(effortScores: number[]) {
  return effortScores.reduce((total, score) => total + xpForEffort(score), 0);
}
