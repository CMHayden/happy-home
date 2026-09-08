"use client";

import { useEffect, useState } from "react";
import { getGreeting } from "@/lib/greeting";

type HomeGreetingProps = {
  username: string;
};

export function HomeGreeting({ username }: HomeGreetingProps) {
  const [greeting, setGreeting] = useState(() => getGreeting());

  useEffect(() => {
    setGreeting(getGreeting());
  }, []);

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
