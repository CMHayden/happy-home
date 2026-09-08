"use client";

import { useEffect, useState } from "react";
import type { WallpageData } from "@/lib/wallpage-types";
import { ScreenHouse } from "./screen-house";
import { ScreenToday } from "./screen-today";
import { ScreenWeek } from "./screen-week";

const SCREEN_SEQUENCE = [0, 1, 0, 2] as const;
const STEP_DURATIONS_MS = [60_000, 20_000, 60_000, 20_000] as const;

type WallPageProps = {
  data: WallpageData;
};

export function WallPage({ data }: WallPageProps) {
  const [step, setStep] = useState(0);
  const screen = SCREEN_SEQUENCE[step];

  useEffect(() => {
    const timer = setTimeout(() => {
      setStep((current) => (current + 1) % SCREEN_SEQUENCE.length);
    }, STEP_DURATIONS_MS[step]);

    return () => clearTimeout(timer);
  }, [step]);

  return (
    <div className="relative h-dvh overflow-hidden bg-background">
      <div
        className={`h-full transition-opacity duration-700 ${
          screen === 0 ? "opacity-100" : "pointer-events-none absolute inset-0 opacity-0"
        }`}
        aria-hidden={screen !== 0}
      >
        <ScreenToday data={data} />
      </div>
      <div
        className={`h-full transition-opacity duration-700 ${
          screen === 1 ? "opacity-100" : "pointer-events-none absolute inset-0 opacity-0"
        }`}
        aria-hidden={screen !== 1}
      >
        <ScreenWeek data={data} />
      </div>
      <div
        className={`h-full transition-opacity duration-700 ${
          screen === 2 ? "opacity-100" : "pointer-events-none absolute inset-0 opacity-0"
        }`}
        aria-hidden={screen !== 2}
      >
        <ScreenHouse data={data} />
      </div>
    </div>
  );
}
