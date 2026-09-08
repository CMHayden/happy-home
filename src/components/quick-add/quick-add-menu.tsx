"use client";

type QuickAddMenuProps = {
  onSelect: (type: "chore" | "activity" | "event" | "note") => void;
  onClose: () => void;
};

const items = [
  {
    type: "chore" as const,
    label: "Add Chore",
    description: "Create a recurring household task",
    icon: "✓",
    color: "bg-lavender-light",
  },
  {
    type: "activity" as const,
    label: "Add Activity",
    description: "Plan something fun to do together",
    icon: "🎮",
    color: "bg-pink-light",
  },
  {
    type: "event" as const,
    label: "Add Event",
    description: "Schedule something on the calendar",
    icon: "📅",
    color: "bg-yellow-light",
  },
  {
    type: "note" as const,
    label: "Add Note",
    description: "Jot down an idea or reminder",
    icon: "📝",
    color: "bg-mint-light",
  },
];

export function QuickAddMenu({ onSelect, onClose }: QuickAddMenuProps) {
  return (
    <div className="fixed inset-0 z-[60] flex flex-col justify-end">
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0 bg-ink/40"
        onClick={onClose}
      />
      <div className="relative mx-auto w-full max-w-md rounded-t-xl border-[3px] border-b-0 border-ink bg-background px-5 pb-8 pt-5 shadow-[0_-4px_0_#0B0B0B]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl tracking-tight text-ink uppercase">
            Add New
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-bold tracking-wide text-muted uppercase"
          >
            Cancel
          </button>
        </div>
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.type}>
              <button
                type="button"
                onClick={() => onSelect(item.type)}
                className="flex w-full items-center gap-4 rounded-lg border-[3px] border-ink bg-surface px-4 py-4 text-left shadow-[3px_3px_0_#0B0B0B] transition-transform active:translate-x-[1px] active:translate-y-[1px] active:shadow-[2px_2px_0_#0B0B0B]"
              >
                <span
                  className={`flex size-11 shrink-0 items-center justify-center rounded-md border-2 border-ink text-xl ${item.color}`}
                >
                  {item.icon}
                </span>
                <span>
                  <span className="block text-sm font-extrabold tracking-wide text-ink uppercase">
                    {item.label}
                  </span>
                  <span className="mt-0.5 block text-sm text-muted">
                    {item.description}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
