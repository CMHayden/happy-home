import type { WallpageData } from "@/lib/wallpage-types";
import { ActivityIcon } from "@/components/activity-icon";
import { formatAssignee } from "@/lib/wallpage-types";
import { WallCard, WallShell } from "./wall-shell";
import { WallStatCard } from "./wall-weather";
import {
  wallBody,
  wallBodySecondary,
  wallCardTitle,
  wallMeta,
  wallSectionLabel,
} from "./wall-styles";

type ScreenHouseProps = {
  data: WallpageData;
};

export function ScreenHouse({ data }: ScreenHouseProps) {
  const maxPoints = Math.max(
    ...data.currentWeekPoints.map((row) => row.xp),
    1,
  );
  const streakWeeks = Math.max(data.archivedWeekCount, 1);
  const hasGardenTasks = data.gardenTasks.length > 0;

  return (
    <WallShell
      title="House status"
      subtitle="💗 Good together"
      location={data.weather.location.toUpperCase()}
      activeScreen={2}
    >
      <div className="grid h-full grid-cols-12 grid-rows-[auto_1fr_1fr] gap-4">
        <div className="col-span-12 grid grid-cols-3 gap-4">
          <WallStatCard
            emoji="🔥"
            label="Streak"
            value={`${streakWeeks} ${streakWeeks === 1 ? "week" : "weeks"}`}
            className="bg-yellow-light"
          />
          <WallStatCard
            emoji="✅"
            label="This week"
            value={`${data.weekChoresDone}/${data.weekChoresTotal || "—"}`}
            detail={
              <p className={wallBodySecondary}>Chores completed this week</p>
            }
            className="bg-lavender-light"
          />
          <ChoreBalanceCard
            points={data.currentWeekPoints}
            maxPoints={maxPoints}
          />
        </div>

        <div className="col-span-6 row-span-2 min-h-0">
          <WeekendIdeaPanel data={data} />
        </div>

        <div className="col-span-6 row-span-1 min-h-0">
          <HouseInfoCard
            insideTemp={data.insideTemp}
            climateRooms={data.climateRooms}
            climateAnyPowered={data.climateAnyPowered}
            climateNextLabel={data.climateNextLabel}
            climateTimerLabel={data.climateTimerLabel}
          />
        </div>

        <div
          className={`col-span-6 row-span-1 grid min-h-0 gap-4 ${
            hasGardenTasks ? "grid-cols-2" : "grid-cols-1"
          }`}
        >
          {hasGardenTasks ? <GardenCard tasks={data.gardenTasks} /> : null}
          <BinNightCard compact={!hasGardenTasks} />
        </div>
      </div>
    </WallShell>
  );
}

function ChoreBalanceCard({
  points,
  maxPoints,
}: {
  points: WallpageData["currentWeekPoints"];
  maxPoints: number;
}) {
  return (
    <WallStatCard
      emoji="🏆"
      label="XP this week"
      detail={
        <ul className="flex flex-col gap-3">
          {points.map((row) => (
            <li key={row.username}>
              <div className="mb-1 flex items-center justify-between gap-3">
                <span className={wallMeta}>
                  {formatAssignee(row.username)} · L{row.level}
                </span>
                <span className="font-display text-3xl leading-none text-ink">
                  {row.xp}
                </span>
              </div>
              <div className="h-5 overflow-hidden rounded-md border-[3px] border-ink bg-surface">
                <div
                  className="h-full bg-lavender"
                  style={{ width: `${(row.xp / maxPoints) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      }
      className="bg-pink-light"
    />
  );
}

function WeekendIdeaPanel({ data }: { data: WallpageData }) {
  const idea = data.weekendIdea;

  return (
    <div className="flex h-full flex-col items-center justify-center rounded-xl border-[3px] border-ink bg-pink-light p-6 text-center shadow-[4px_4px_0_#0B0B0B]">
      <p className={wallCardTitle}>✨ Weekend idea</p>
      {idea ? (
        <>
          <ActivityIcon icon={idea.icon} size={112} className="mt-6" />
          <p className="mt-4 font-display text-[2.5rem] leading-tight tracking-wide text-ink uppercase">
            {idea.title}
          </p>
          {data.saturdayWeather ? (
            <p className={`mt-4 ${wallBody}`}>
              {data.saturdayLabel} · {data.saturdayWeather.temperature}° ·{" "}
              {data.saturdayWeather.label}
            </p>
          ) : null}
          <p className={`mt-2 ${wallBodySecondary}`}>
            Saved idea from your activity jar
          </p>
        </>
      ) : (
        <p className={`mt-6 ${wallBodySecondary}`}>
          Add ideas to your jar for weekend inspiration
        </p>
      )}
    </div>
  );
}

function HouseInfoCard({
  insideTemp,
  climateRooms,
  climateAnyPowered,
  climateNextLabel,
  climateTimerLabel,
}: {
  insideTemp: number | null;
  climateRooms: WallpageData["climateRooms"];
  climateAnyPowered: boolean;
  climateNextLabel: string | null;
  climateTimerLabel: string | null;
}) {
  const insideValue =
    insideTemp == null
      ? "—"
      : `${Number.isInteger(insideTemp) ? insideTemp : insideTemp.toFixed(1)}°`;

  const roomDetail =
    climateRooms.length > 0
      ? climateRooms
          .map(
            (room) =>
              `${room.name} ${Number.isInteger(room.temp) ? room.temp : room.temp.toFixed(1)}°`,
          )
          .join(" · ")
      : null;

  const climateExtra = climateTimerLabel ?? climateNextLabel;

  const stats = [
    { emoji: "☀️", label: "Solar", value: "—" },
    { emoji: "🔋", label: "Battery", value: "—" },
    {
      emoji: climateAnyPowered ? "❄️" : "🌡️",
      label: climateAnyPowered ? "Inside · AC on" : "Inside",
      value: insideValue,
      detail: [roomDetail, climateExtra].filter(Boolean).join(" · ") || null,
    },
    { emoji: "🚗", label: "Car", value: "—" },
    { emoji: "📶", label: "Internet", value: "Online" },
  ];

  return (
    <WallCard title="🏠 House" headerClassName="bg-lavender" className="h-full">
      <ul className="flex h-full flex-col justify-center gap-4">
        {stats.map((stat) => (
          <li
            key={stat.label}
            className="flex items-center justify-between gap-4"
          >
            <span className="min-w-0">
              <span className={wallBody}>
                {stat.emoji} {stat.label}
              </span>
              {"detail" in stat && stat.detail ? (
                <span className={`mt-1 block ${wallBodySecondary}`}>
                  {stat.detail}
                </span>
              ) : null}
            </span>
            <span
              className={`shrink-0 font-display text-3xl leading-none tracking-wide uppercase ${
                stat.value === "—" ? "text-ink/40" : "text-ink"
              }`}
            >
              {stat.value}
            </span>
          </li>
        ))}
      </ul>
    </WallCard>
  );
}

function GardenCard({ tasks }: { tasks: WallpageData["gardenTasks"] }) {
  return (
    <WallCard title="🌱 Garden" headerClassName="bg-mint" className="h-full">
      <ul className="flex h-full flex-col justify-center gap-4">
        {tasks.map((task) => (
          <li
            key={`${task.id}-${task.dayLabel}`}
            className="flex items-center justify-between gap-3"
          >
            <span className={wallBody}>{task.title}</span>
            <span className={wallMeta}>{task.dayLabel}</span>
          </li>
        ))}
      </ul>
    </WallCard>
  );
}

function BinNightCard({ compact }: { compact: boolean }) {
  return (
    <div
      className={`flex h-full flex-col items-center justify-center rounded-xl border-[3px] border-ink bg-yellow-light text-center shadow-[4px_4px_0_#0B0B0B] ${
        compact ? "px-8 py-6" : "p-5"
      }`}
    >
      <span className={compact ? "text-[5rem] leading-none" : "text-5xl"}>
        🗑️
      </span>
      <p className={`mt-3 ${wallSectionLabel}`}>Next bin night</p>
      <p className="mt-2 font-display text-[2.5rem] leading-none tracking-wide text-ink uppercase">
        Wednesday
      </p>
      <p className={`mt-3 ${wallBodySecondary}`}>Put bins out after 6 PM</p>
    </div>
  );
}
