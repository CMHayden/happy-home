import {
  chunkyCard,
  metaLabel,
  sectionHeading,
} from "@/components/ui/card-styles";
import type { ClimateSuggestion } from "@/lib/aircon/suggestions";

type ClimateSuggestionsProps = {
  suggestions: ClimateSuggestion[];
};

export function ClimateSuggestions({ suggestions }: ClimateSuggestionsProps) {
  if (suggestions.length === 0) return null;

  return (
    <section className="flex flex-col gap-2.5">
      <div>
        <p className={metaLabel}>Insights</p>
        <h2 className={`${sectionHeading} text-sm`}>Suggestions</h2>
      </div>
      <ul className="flex flex-col gap-2">
        {suggestions.map((item) => (
          <li
            key={item.id}
            className={`px-4 py-3 ${chunkyCard} ${item.toneBg}`}
          >
            <p className="text-sm font-extrabold tracking-wide text-ink uppercase">
              {item.icon} {item.headline}
            </p>
            {item.lines.map((line) => (
              <p key={line} className="mt-1 text-sm font-semibold text-ink/75">
                {line}
              </p>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
