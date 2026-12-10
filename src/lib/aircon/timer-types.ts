export const TIMER_PRESETS_MINUTES = [30, 60, 120, 240] as const;

export type ClimateTimerRecord = {
  id: number;
  unitId: string;
  expiresAt: string;
  createdAt: string;
  status: string;
  lastError: string | null;
  claimedAt: string | null;
  completedAt: string | null;
  attemptCount: number;
};

export function remainingMs(expiresAt: string, now = Date.now()) {
  return Math.max(0, Date.parse(expiresAt) - now);
}

export function formatRemaining(expiresAt: string, now = Date.now()) {
  const ms = remainingMs(expiresAt, now);
  const totalMinutes = Math.ceil(ms / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export function formatExpiryLocal(expiresAt: string) {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Perth",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(expiresAt));
}

export function formatMinutesLabel(minutes: number) {
  if (minutes < 60) return `${minutes}m`;
  const hours = minutes / 60;
  return Number.isInteger(hours) ? `${hours}h` : `${hours}h`;
}
