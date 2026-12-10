"use client";

import Link from "next/link";

type MoreMenuProps = {
  onClose: () => void;
};

const items = [
  {
    href: "/climate",
    label: "Climate",
    description: "Aircon temps, power, mode, and setpoint",
    icon: "❄️",
    color: "bg-lavender-light",
  },
  {
    href: "/recipes",
    label: "Recipes",
    description: "Save meals, ingredients, and how to make them",
    icon: "🍳",
    color: "bg-yellow-light",
  },
  {
    href: "/shopping",
    label: "Shopping list",
    description: "Ingredients for upcoming meals, ready to tick off",
    icon: "🛒",
    color: "bg-mint-light",
  },
  {
    href: "/profile",
    label: "Profile",
    description: "XP, level, and Discord tagging",
    icon: "👤",
    color: "bg-pink-light",
  },
];

export function MoreMenu({ onClose }: MoreMenuProps) {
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
          <h2 className="font-display text-2xl tracking-tight text-ink uppercase">More</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-bold tracking-wide text-muted uppercase"
          >
            Close
          </button>
        </div>
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onClose}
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
                  <span className="mt-0.5 block text-sm text-muted">{item.description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
