"use client";

import { getGreeting } from "@/lib/greeting";

type HomeGreetingProps = {
  username: string;
};

export function HomeGreeting({ username }: HomeGreetingProps) {
  // Client-only greeting; computed once per mount (avoids setState-in-effect).
  const greeting = getGreeting();

  return (
    <h1 className="font-display text-[2rem] leading-[1.05] tracking-tight text-ink uppercase sm:text-4xl">
      {greeting},
      <br />
      {username}{" "}
      <span
        aria-hidden="true"
        className="inline-block origin-[70%_70%] animate-[wave_1.6s_ease-in-out_infinite]"
      >
        👋
      </span>
    </h1>
  );
}
