import Image from "next/image";
import type { WeatherIcon, WeatherSnapshot } from "@/lib/weather";
import { chunkyCard, metaLabel } from "@/components/ui/card-styles";

type WeatherCardProps = {
  dateLabel: string;
  weather: WeatherSnapshot;
};

export function WeatherCard({ dateLabel, weather }: WeatherCardProps) {
  return (
    <section
      className={`relative overflow-visible bg-gradient-to-br from-lavender-light via-lavender to-lavender-dark/30 px-5 pb-5 pt-4 ${chunkyCard}`}
    >
      <p className={metaLabel}>{dateLabel}</p>

      <div className="mt-1 flex items-start justify-between gap-2">
        <div className="min-w-0 pt-1">
          <p className="font-display text-[4.5rem] leading-[0.85] tracking-tight text-ink sm:text-[5rem]">
            {weather.temperature}
            <span className="align-top text-[2.5rem]">°</span>
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="rounded-md border-2 border-ink bg-surface/80 px-2 py-0.5 text-[0.65rem] font-extrabold tracking-wide text-ink uppercase">
              {weather.label}
            </span>
            {weather.precipitationProbability != null ? (
              <span className="inline-flex items-center gap-1 rounded-md border-2 border-ink bg-sky-light px-2 py-0.5 text-[0.65rem] font-extrabold tracking-wide text-ink uppercase">
                <DropIcon className="size-3" />
                {weather.precipitationProbability}%
              </span>
            ) : null}
            <span className="text-[0.65rem] font-bold tracking-wide text-ink/80 uppercase">
              {weather.location}
            </span>
          </div>
        </div>

        <div className="relative -mr-1 -mt-3 shrink-0">
          <WeatherIllustration icon={weather.icon} />
        </div>
      </div>
    </section>
  );
}

function WeatherIllustration({ icon }: { icon: WeatherIcon }) {
  if (icon === "sun") {
    return (
      <div className="relative size-28 sm:size-32">
        <span className="absolute -left-3 top-2 animate-float">
          <ChunkySun className="size-16" />
        </span>
        <Image
          src="/icons/cloud.png"
          alt=""
          width={96}
          height={64}
          className="absolute right-0 top-6 h-14 w-auto drop-shadow-[3px_3px_0_#0B0B0B]"
        />
      </div>
    );
  }

  if (icon === "rain" || icon === "storm") {
    return (
      <div className="relative size-28 sm:size-32">
        <Image
          src="/icons/cloud.png"
          alt=""
          width={120}
          height={80}
          className="absolute right-0 top-0 h-20 w-auto drop-shadow-[4px_4px_0_#0B0B0B]"
        />
        <RainDrops className="absolute bottom-2 left-2" />
      </div>
    );
  }

  return (
    <Image
      src="/icons/cloud.png"
      alt=""
      width={120}
      height={80}
      className="h-24 w-auto drop-shadow-[4px_4px_0_#0B0B0B] sm:h-28"
    />
  );
}

function ChunkySun({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none">
      <circle
        cx="32"
        cy="32"
        r="12"
        fill="#FFD84D"
        stroke="#0B0B0B"
        strokeWidth="3"
      />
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

function RainDrops({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="48"
      height="32"
      viewBox="0 0 48 32"
      fill="none"
    >
      {[8, 20, 32].map((x, index) => (
        <path
          key={x}
          d={`M${x} ${6 + index * 2} Q${x - 3} ${14 + index * 2} ${x} ${22 + index * 2} Q${x + 3} ${14 + index * 2} ${x} ${6 + index * 2}Z`}
          fill="#76B7F2"
          stroke="#0B0B0B"
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}

function DropIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 3c3.5 5 6 8.2 6 11a6 6 0 1 1-12 0c0-2.8 2.5-6 6-11Z" />
    </svg>
  );
}
