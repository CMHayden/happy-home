import type { CalendarDay } from "@/lib/calendar-types";
import { ActivityIcon } from "@/components/activity-icon";
import type { WallSmartUpdate } from "@/lib/wallpage-types";
import { formatAssignee } from "@/lib/wallpage-types";
import type { WallpageData } from "@/lib/wallpage-types";
import {
  WallCard,
  WallNewsTicker,
  WallShell,
} from "./wall-shell";
import {
  WallTaskRow,
  WallWeatherHero,
  WeatherEmoji,
} from "./wall-weather";
import { wallBody, wallBodySecondary, wallCardTitle, wallMeta } from "./wall-styles";

type ScreenTodayProps = {
  data: WallpageData;
};

export function ScreenToday({ data }: ScreenTodayProps) {
  return (
    <WallShell
      title="Today"
      subtitle={`${data.weekdayLabel} · ${data.dateLabel}`}
      location={data.weather.location.toUpperCase()}
      activeScreen={0}
      footerExtra={<WallNewsTicker headlines={data.newsHeadlines} />}
    >
      <div className="grid h-full grid-cols-12 grid-rows-2 gap-4">
        <div className="col-span-3 row-span-1 min-h-0">
          <WallWeatherHero weather={data.weather} />
        </div>

        <div className="col-span-6 row-span-1 min-h-0">
          <WallCard title="Today's plan" headerClassName="bg-lavender" className="h-full">
            {data.todayChores.length === 0 ? (
              <p className={wallBodySecondary}>No chores due today — enjoy the calm.</p>
            ) : (
              <ul className="flex h-full flex-col justify-center gap-3">
                {data.todayChores.map((chore) => (
                  <li key={chore.id}>
                    <WallTaskRow
                      title={chore.title}
                      assignee={formatAssignee(chore.username)}
                      completed={chore.completedToday}
                    />
                  </li>
                ))}
              </ul>
            )}
          </WallCard>
        </div>

        <div className="col-span-3 row-span-1 min-h-0">
          <WallCard title="Week at a glance" headerClassName="bg-lavender" className="h-full">
            <ul className="flex h-full flex-col justify-center gap-4">
              {data.weekForecast.slice(0, 4).map((day) => {
                const weekDay = data.weekDays.find((entry) => entry.date === day.date);
                return (
                  <li
                    key={day.date}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className={wallMeta}>
                      {weekDay?.label.split(" ")[0] ?? day.date.slice(5)}
                    </span>
                    <WeatherEmoji icon={day.icon} />
                    <span className="font-display text-3xl leading-none text-ink">
                      {day.temperature}°
                    </span>
                  </li>
                );
              })}
            </ul>
          </WallCard>
        </div>

        <div className="col-span-3 row-span-1 min-h-0">
          <SmartUpdateCard update={data.smartUpdate} />
        </div>

        <div className="col-span-6 row-span-1 min-h-0">
          <TonightCard activities={data.tonightActivities} />
        </div>

        <div className="col-span-3 row-span-1 min-h-0">
          <WeekendIdeaCard data={data} />
        </div>
      </div>
    </WallShell>
  );
}

function SmartUpdateCard({ update }: { update: WallSmartUpdate }) {
  return (
    <div className="flex h-full flex-col justify-center rounded-xl border-[3px] border-ink bg-yellow-light p-5 shadow-[4px_4px_0_#0B0B0B]">
      <p className={wallCardTitle}>
        {update.icon} {update.headline}
      </p>
      {update.lines.map((line) => (
        <p key={line} className={`mt-3 ${wallBody}`}>
          {line}
        </p>
      ))}
    </div>
  );
}

function TonightCard({
  activities,
}: {
  activities: WallpageData["tonightActivities"];
}) {
  return (
    <WallCard title="Tonight" headerClassName="bg-pink" bodyClassName="bg-pink-light" className="h-full">
      {activities.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center text-center">
          <p className={wallBody}>Nothing planned yet.</p>
          <p className={`mt-4 ${wallBodySecondary}`}>✨ Add something fun</p>
        </div>
      ) : (
        <ul className="flex h-full flex-col justify-center gap-4">
          {activities.map((activity) => (
            <li
              key={activity.id}
              className="flex items-center gap-5 rounded-lg border-[3px] border-ink bg-pink px-4 py-4"
            >
              <ActivityIcon icon={activity.icon} size={96} />
              <div>
                <p className="font-display text-[2rem] leading-tight tracking-wide text-ink uppercase">
                  {activity.title}
                </p>
                {activity.time ? (
                  <p className={`mt-1 ${wallMeta}`}>{activity.time}</p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </WallCard>
  );
}

function WeekendIdeaCard({ data }: { data: WallpageData }) {
  const idea = data.weekendIdea;

  return (
    <div className="flex h-full flex-col items-center justify-center rounded-xl border-[3px] border-ink bg-mint-light p-5 text-center shadow-[4px_4px_0_#0B0B0B]">
      <p className={wallCardTitle}>Weekend idea</p>
      {idea ? (
        <>
          <ActivityIcon icon={idea.icon} size={88} className="mt-4" />
          <p className="mt-3 font-display text-[2rem] leading-tight tracking-wide text-ink uppercase">
            {idea.title}
          </p>
          {data.saturdayWeather ? (
            <p className={`mt-3 ${wallBodySecondary}`}>
              {data.saturdayLabel} · {data.saturdayWeather.temperature}°
            </p>
          ) : null}
          <p className={`mt-2 ${wallBodySecondary}`}>Great weather for something fun</p>
        </>
      ) : (
        <p className={`mt-4 ${wallBodySecondary}`}>Add ideas to your activity jar</p>
      )}
    </div>
  );
}
