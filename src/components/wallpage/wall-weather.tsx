"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import type { WeatherIcon, WeatherSnapshot } from "@/lib/weather-types";
import {
  wallBodySecondary,
  wallChunky,
  wallMeta,
  wallSectionLabel,
  wallTemp,
} from "./wall-styles";

const PERTH_TIMEZONE = "Australia/Perth";

function formatWallClock(date: Date) {
  const time = new Intl.DateTimeFormat("en-AU", {
    timeZone: PERTH_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date);

  const hour = time.find((part) => part.type === "hour")?.value ?? "";
  const minute = time.find((part) => part.type === "minute")?.value ?? "";
  const dayPeriod = time.find((part) => part.type === "dayPeriod")?.value ?? "";

  return {
    hourMinute: `${hour}:${minute}`,
    dayPeriod: dayPeriod.toUpperCase(),
  };
}

export function WallClock({
  variant = "footer",
}: {
  variant?: "header" | "footer" | "hero";
}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const { hourMinute, dayPeriod } = formatWallClock(now);

  if (variant === "hero") {
    return (
      <div className="flex items-start gap-3">
        <span className="font-display text-[7rem] leading-none tracking-tight text-ink">
          {hourMinute}
        </span>
        <span className="pt-4 font-display text-[2.5rem] leading-none text-ink">
          {dayPeriod}
        </span>
      </div>
    );
  }

  if (variant === "header") {
    return (
      <div className="flex items-start justify-end gap-2">
        <span className="font-display text-[5rem] leading-none tracking-tight text-ink">
          {hourMinute}
        </span>
        <span className="pt-2 font-display text-[1.75rem] leading-none text-ink">
          {dayPeriod}
        </span>
      </div>
    );
  }

  return (
    <span className="shrink-0 font-display text-2xl tracking-wide text-ink">
      {hourMinute} {dayPeriod}
    </span>
  );
}

export function WallWeatherHero({ weather }: { weather: WeatherSnapshot }) {
  return (
    <div
      className={`flex h-full flex-col items-center justify-center bg-lavender-light text-center ${wallChunky}`}
    >
      <WallWeatherIllustration icon={weather.icon} />
      <p className={`mt-2 ${wallTemp}`}>{weather.temperature}°</p>
      <p className={`mt-2 ${wallSectionLabel}`}>{weather.label}</p>
      {weather.precipitationProbability != null ? (
        <p className={`mt-2 ${wallMeta}`}>Rain {weather.precipitationProbability}%</p>
      ) : null}
    </div>
  );
}

function WallWeatherIllustration({ icon }: { icon: WeatherIcon }) {
  if (icon === "sun") {
    return (
      <div className="relative flex h-32 w-40 items-center justify-center">
        <ChunkySun className="absolute left-0 size-20" />
        <Image
          src="/icons/cloud.png"
          alt=""
          width={120}
          height={80}
          className="absolute right-0 h-24 w-auto drop-shadow-[4px_4px_0_#0B0B0B]"
        />
      </div>
    );
  }

  return (
    <Image
      src="/icons/cloud.png"
      alt=""
      width={140}
      height={96}
      className="h-28 w-auto drop-shadow-[4px_4px_0_#0B0B0B]"
    />
  );
}

export function WallWeatherStrip({
  days,
}: {
  days: Array<{
    date: string;
    label: string;
    isToday: boolean;
    temperature: number;
    icon: WeatherIcon;
  }>;
}) {
  return (
    <div className={`grid grid-cols-7 gap-3 ${wallChunky} bg-surface p-4`}>
      {days.map((day) => (
        <div
          key={day.date}
          className={`flex flex-col items-center gap-2 rounded-lg px-2 py-3 text-center ${
            day.isToday ? "border-[3px] border-ink bg-lavender" : ""
          }`}
        >
          <span className={wallMeta}>{day.label.split(" ")[0]}</span>
          <span className="font-display text-3xl leading-none text-ink">
            {day.date.slice(8, 10).replace(/^0/, "")}
          </span>
          <WeatherEmoji icon={day.icon} size="lg" />
          <span className="font-display text-3xl leading-none text-ink">
            {day.temperature}°
          </span>
        </div>
      ))}
    </div>
  );
}

export function WeatherEmoji({
  icon,
  size = "md",
}: {
  icon: WeatherIcon;
  size?: "md" | "lg";
}) {
  const className = size === "lg" ? "text-4xl" : "text-2xl";
  if (icon === "rain" || icon === "storm") return <span className={className}>🌧️</span>;
  if (icon === "sun") return <span className={className}>☀️</span>;
  return <span className={className}>☁️</span>;
}

function ChunkySun({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none">
      <circle cx="32" cy="32" r="12" fill="#FFD84D" stroke="#0B0B0B" strokeWidth="3" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return (
          <line
            key={deg}
            x1={32 + Math.cos(rad) * 18}
            y1={32 + Math.sin(rad) * 18}
            x2={32 + Math.cos(rad) * 24}
            y2={32 + Math.sin(rad) * 24}
            stroke="#0B0B0B"
            strokeWidth="3"
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}

export function WallTaskRow({
  title,
  assignee,
  completed,
  color = "bg-lavender-light",
}: {
  title: string;
  assignee: string;
  completed: boolean;
  color?: string;
}) {
  return (
    <div
      className={`flex items-center gap-4 rounded-lg border-[3px] border-ink px-4 py-3 ${color}`}
    >
      <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-md border-[3px] border-ink ${
          completed ? "bg-yellow" : "bg-surface"
        }`}
      >
        {completed ? "✓" : ""}
      </span>
      <span
        className={`flex-1 font-display text-[1.65rem] leading-tight tracking-wide text-ink uppercase ${
          completed ? "line-through opacity-60" : ""
        }`}
      >
        {title}
      </span>
      <span className={wallMeta}>{assignee}</span>
    </div>
  );
}

export function WallScheduleBlock({
  title,
  time,
  kind,
  subtitle,
  moved,
}: {
  title: string;
  time?: string | null;
  kind: "chore" | "activity" | "event" | "outdoor";
  subtitle?: string;
  moved?: string;
}) {
  const colors = {
    chore: "bg-lavender-light",
    activity: "bg-pink-light",
    event: "bg-yellow-light",
    outdoor: "bg-mint-light",
  };
  const icons = {
    chore: "🟪",
    activity: "🩷",
    event: "🟨",
    outdoor: "🌱",
  };

  return (
    <div className={`rounded-lg border-[3px] border-ink px-4 py-3 ${colors[kind]}`}>
      <div className="flex items-start gap-3">
        <span className="text-2xl leading-none">{icons[kind]}</span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[1.5rem] leading-tight tracking-wide text-ink uppercase">
            {title}
          </p>
          {time ? <p className={`mt-1 ${wallMeta}`}>{time}</p> : null}
          {subtitle ? <p className={`mt-1 ${wallBodySecondary}`}>{subtitle}</p> : null}
          {moved ? (
            <div className="mt-2 flex items-center gap-2">
              <span className="rounded-md border-2 border-ink bg-yellow px-2 py-0.5 text-base font-extrabold tracking-wide text-ink uppercase">
                Moved
              </span>
              <span className={wallBodySecondary}>{moved}</span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function WallStatCard({
  emoji,
  label,
  value,
  detail,
  className = "bg-yellow-light",
}: {
  emoji: string;
  label: string;
  value?: string;
  detail?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex h-full flex-col justify-between p-5 ${wallChunky} ${className}`}
    >
      <p className={wallSectionLabel}>
        {emoji} {label}
      </p>
      {value ? (
        <p className="font-display text-[4rem] leading-none tracking-tight text-ink uppercase">
          {value}
        </p>
      ) : null}
      {detail ? <div className={value ? "mt-3" : "mt-4 flex-1"}>{detail}</div> : null}
    </div>
  );
}
