import type { WallpageData } from "@/lib/wallpage-types";
import { WallCard, WallShell } from "./wall-shell";
import { WallScheduleBlock, WallWeatherStrip } from "./wall-weather";
import { wallBodySecondary } from "./wall-styles";

type ScreenWeekProps = {
  data: WallpageData;
};

export function ScreenWeek({ data }: ScreenWeekProps) {
  const weatherStrip = data.weekDays.map((day) => {
    const forecast = data.weekForecast.find((entry) => entry.date === day.date);
    return {
      date: day.date,
      label: day.label,
      isToday: day.isToday,
      temperature: forecast?.temperature ?? day.weather?.temperature ?? 0,
      icon: forecast?.icon ?? day.weather?.icon ?? ("cloud" as const),
    };
  });

  const panels = data.weekSchedulePanels;
  const gridClass =
    panels.length <= 2
      ? "grid-cols-2"
      : panels.length === 3
        ? "grid-cols-3"
        : "grid-cols-2 grid-rows-2";

  return (
    <WallShell
      title="Week"
      subtitle="Next 7 days"
      location={data.weather.location.toUpperCase()}
      activeScreen={1}
    >
      <div className="flex h-full flex-col gap-4">
        <WallWeatherStrip days={weatherStrip} />

        {panels.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-xl border-[3px] border-ink bg-lavender-light p-8 text-center shadow-[4px_4px_0_#0B0B0B]">
            <p className={wallBodySecondary}>
              A quiet week ahead — nothing scheduled yet.
            </p>
          </div>
        ) : (
          <div className={`grid min-h-0 flex-1 gap-4 ${gridClass}`}>
            {panels.map((panel) => (
              <WallCard
                key={panel.id}
                title={panel.title}
                headerClassName={
                  panel.id === "today" ? "bg-ink !text-white" : "bg-lavender"
                }
                className="min-h-0"
              >
                <ul className="flex flex-col justify-center gap-3">
                  {panel.items.map((item) => (
                    <li key={item.id}>
                      <WallScheduleBlock
                        title={item.title}
                        time={item.time}
                        kind={item.kind}
                        subtitle={item.subtitle}
                        moved={item.moved}
                      />
                    </li>
                  ))}
                </ul>
              </WallCard>
            ))}
          </div>
        )}
      </div>
    </WallShell>
  );
}
