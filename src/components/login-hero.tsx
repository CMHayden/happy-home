import Image from "next/image";

export function LoginHero() {
  return (
    <header className="flex flex-col items-center gap-4 text-center">
      <div
        className="relative flex h-36 w-full items-center justify-center overflow-visible pt-2"
        aria-hidden="true"
      >
        <span className="absolute left-[8%] top-6 animate-float">
          <Image
            src="/icons/cloud.png"
            alt=""
            width={72}
            height={48}
            className="h-12 w-auto"
            priority
          />
        </span>
        <span className="absolute left-[28%] top-2 text-lavender-dark opacity-80">
          <StarIcon className="size-3" />
        </span>
        <span className="absolute right-[26%] top-3 text-sun">
          <StarIcon className="size-3.5" />
        </span>
        <span className="absolute right-[8%] top-5 animate-spin-slow text-sun">
          <SunIcon />
        </span>
        <Image
          src="/icons/house.png"
          alt=""
          width={120}
          height={120}
          className="relative z-10 h-28 w-auto drop-shadow-[3px_3px_0_#0B0B0B]"
          priority
        />
      </div>

      <h1 className="font-display text-5xl leading-none tracking-tight text-ink sm:text-6xl">
        HAPPY
        <br />
        HOME
      </h1>

      <p className="rounded border-[3px] border-ink bg-pink px-4 py-2 text-sm font-extrabold tracking-wide text-ink shadow-[4px_4px_0_#0B0B0B]">
        YOUR HOME. ORGANISED.
      </p>
    </header>
  );
}

function SunIcon() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
      <circle
        cx="18"
        cy="18"
        r="8"
        fill="#FFD84D"
        stroke="#0B0B0B"
        strokeWidth="2.5"
      />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const x1 = 18 + Math.cos(rad) * 12;
        const y1 = 18 + Math.sin(rad) * 12;
        const x2 = 18 + Math.cos(rad) * 16;
        const y2 = 18 + Math.sin(rad) * 16;
        return (
          <line
            key={deg}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#0B0B0B"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}

function StarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="currentColor">
      <path d="M8 0 L9.5 6.5 L16 8 L9.5 9.5 L8 16 L6.5 9.5 L0 8 L6.5 6.5 Z" />
    </svg>
  );
}
