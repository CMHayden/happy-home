import Link from "next/link";
import type { AdminData } from "@/lib/admin";
import { chunkyCard, sectionHeading } from "@/components/ui/card-styles";
import { AdminManage } from "./admin/admin-manage";

type AdminDashboardProps = {
  data: AdminData;
};

type ReadOnlySection = {
  title: string;
  count?: number;
  value: unknown;
};

export function AdminDashboard({ data }: AdminDashboardProps) {
  const readOnlySections: ReadOnlySection[] = [
    { title: "Meta", value: data.meta },
    { title: "Weather (current)", value: data.weather },
    {
      title: "Week forecast",
      count: data.weekForecast.length,
      value: data.weekForecast,
    },
    {
      title: "Calendar (past + upcoming)",
      count: data.calendar.days.length,
      value: data.calendar,
    },
    { title: "Wallpage (computed)", value: data.wallpage },
  ];

  return (
    <main className="min-h-dvh bg-background px-5 py-8 pb-16 sm:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className={sectionHeading}>Admin</p>
            <h1 className="font-display text-3xl tracking-wide text-ink uppercase">
              Manage data
            </h1>
            <p className="mt-2 text-sm font-semibold text-ink/70">
              Generated {formatTimestamp(data.generatedAt)}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/"
              className="rounded-lg border-[3px] border-ink bg-lavender px-4 py-2 text-sm font-extrabold tracking-wide text-ink uppercase"
            >
              Home
            </Link>
            <Link
              href="/wallpage"
              className="rounded-lg border-[3px] border-ink bg-yellow px-4 py-2 text-sm font-extrabold tracking-wide text-ink uppercase"
            >
              Wall display
            </Link>
          </div>
        </header>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCard label="Users" value={data.users.length} />
          <SummaryCard label="Chores" value={data.chores.length} />
          <SummaryCard label="Activities" value={data.activities.length} />
          <SummaryCard label="Events" value={data.events.length} />
        </div>

        <AdminManage data={data} />

        <div className="flex flex-col gap-5">
          <h2 className="font-display text-xl tracking-wide text-ink uppercase">
            Read-only data
          </h2>
          {readOnlySections.map((section) => (
            <ReadOnlySection key={section.title} section={section} />
          ))}
        </div>
      </div>
    </main>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className={`${chunkyCard} bg-surface px-4 py-3`}>
      <p className="text-xs font-extrabold tracking-wide text-ink/60 uppercase">
        {label}
      </p>
      <p className="font-display text-3xl leading-none text-ink">{value}</p>
    </div>
  );
}

function ReadOnlySection({ section }: { section: ReadOnlySection }) {
  return (
    <section className={`${chunkyCard} overflow-hidden bg-surface`}>
      <div className="flex items-center justify-between gap-3 border-b-[3px] border-ink bg-yellow-light px-4 py-3">
        <h3 className={sectionHeading}>{section.title}</h3>
        {section.count != null ? (
          <span className="rounded-md border-2 border-ink bg-surface px-2 py-0.5 text-xs font-extrabold text-ink">
            {section.count}
          </span>
        ) : null}
      </div>
      <pre className="max-h-80 overflow-auto p-4 text-xs leading-relaxed font-mono text-ink whitespace-pre-wrap break-words">
        {JSON.stringify(section.value, null, 2)}
      </pre>
    </section>
  );
}

function formatTimestamp(iso: string) {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: "Australia/Perth",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}
