import type { ReactNode } from "react";
import {
  wallCardTitle,
  wallChunky,
  wallScreenSubtitle,
  wallScreenTitle,
} from "./wall-styles";
import { WallClock } from "./wall-weather";

type WallShellProps = {
  title: string;
  subtitle?: string;
  location?: string;
  activeScreen: 0 | 1 | 2;
  footerExtra?: ReactNode;
  children: ReactNode;
};

export function WallShell({
  title,
  subtitle,
  location,
  activeScreen,
  footerExtra,
  children,
}: WallShellProps) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background p-8">
      <header className="flex shrink-0 items-start justify-between gap-6 pb-5">
        <div className="min-w-0">
          <h1 className={wallScreenTitle}>{title}</h1>
          {subtitle ? <p className={`mt-2 ${wallScreenSubtitle}`}>{subtitle}</p> : null}
        </div>
        <div className="shrink-0 text-right">
          <WallClock variant="header" />
          {location ? (
            <p className={`mt-1 ${wallScreenSubtitle}`}>{location}</p>
          ) : null}
        </div>
      </header>

      <main className="min-h-0 flex-1">{children}</main>

      <footer className="flex shrink-0 items-center justify-between gap-6 pt-4">
        <WallPageIndicator activeScreen={activeScreen} />
        <div className="min-w-0 flex-1">{footerExtra}</div>
        <WallClock variant="footer" />
      </footer>
    </div>
  );
}

function WallPageIndicator({ activeScreen }: { activeScreen: 0 | 1 | 2 }) {
  const labels = ["Today", "Week", "House"] as const;

  return (
    <div className="flex items-center gap-5">
      {labels.map((label, index) => (
        <div key={label} className="flex items-center gap-2">
          <span
            className={`size-3 rounded-sm border-2 border-ink ${
              activeScreen === index ? "bg-lavender" : "bg-surface"
            }`}
          />
          <span
            className={`text-lg font-extrabold tracking-wide uppercase ${
              activeScreen === index ? "text-ink" : "text-ink/40"
            }`}
          >
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}

type WallCardProps = {
  children: ReactNode;
  className?: string;
  title?: string;
  headerClassName?: string;
  bodyClassName?: string;
};

export function WallCard({
  children,
  className = "",
  title,
  headerClassName = "bg-yellow",
  bodyClassName = "bg-surface",
}: WallCardProps) {
  return (
    <div className={`flex min-h-0 flex-col overflow-hidden ${wallChunky} ${className}`}>
      {title ? (
        <div
          className={`shrink-0 border-b-[3px] border-ink px-5 py-3 ${wallCardTitle} ${headerClassName}`}
        >
          {title}
        </div>
      ) : null}
      <div className={`min-h-0 flex-1 p-5 ${bodyClassName}`}>{children}</div>
    </div>
  );
}

export function WallPanel({
  children,
  className = "",
  bg = "bg-surface",
}: {
  children: ReactNode;
  className?: string;
  bg?: string;
}) {
  return (
    <div className={`${wallChunky} p-5 ${bg} ${className}`}>{children}</div>
  );
}

export function WallNewsTicker({ headlines }: { headlines: string[] }) {
  if (headlines.length === 0) return null;

  return (
    <div className="flex min-w-0 items-center gap-4 overflow-hidden">
      <span className="shrink-0 rounded-md border-2 border-ink bg-lavender px-3 py-1 text-base font-extrabold tracking-wide text-ink uppercase">
        Top stories
      </span>
      <p className="truncate text-lg font-bold text-ink">
        {headlines.join("  ·  ")}
      </p>
    </div>
  );
}
