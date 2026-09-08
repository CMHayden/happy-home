"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";

type NavLink = {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  activeColor: string;
};

const links: NavLink[] = [
  { href: "/", label: "Home", icon: HomeIcon, activeColor: "bg-lavender" },
  {
    href: "/calendar",
    label: "Calendar",
    icon: CalendarIcon,
    activeColor: "bg-mint-light",
  },
  {
    href: "/activities",
    label: "Activities",
    icon: ActivitiesIcon,
    activeColor: "bg-pink-light",
  },
];

export function BottomNav({
  onAdd,
  onMore,
}: {
  onAdd: () => void;
  onMore: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-50 overflow-visible border-t-[3px] border-ink bg-ink pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5 items-end overflow-visible px-1">
        {links.slice(0, 2).map((item) => (
          <NavItem
            key={item.label}
            item={item}
            active={isActive(pathname, item.href)}
          />
        ))}
        <li className="flex justify-center overflow-visible">
          <button
            type="button"
            onClick={onAdd}
            aria-label="Add"
            className="-mt-10 flex size-16 items-center justify-center rounded-xl border-[3px] border-ink bg-yellow text-ink shadow-[4px_4px_0_#0B0B0B] transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#0B0B0B]"
          >
            <PlusIcon className="size-8" />
          </button>
        </li>
        {links.slice(2).map((item) => (
          <NavItem
            key={item.label}
            item={item}
            active={isActive(pathname, item.href)}
          />
        ))}
        <MoreNavButton
          active={
            pathname.startsWith("/recipes") ||
            pathname.startsWith("/shopping") ||
            pathname.startsWith("/profile")
          }
          onClick={onMore}
        />
      </ul>
    </nav>
  );
}

function NavItem({ item, active }: { item: NavLink; active: boolean }) {
  const Icon = item.icon;
  return (
    <li>
      <Link
        href={item.href}
        className="flex flex-col items-center gap-0.5 py-1"
      >
        <span
          className={`flex flex-col items-center gap-1 rounded-lg border-[2.5px] px-3 py-1.5 transition-colors ${
            active
              ? `${item.activeColor} border-ink text-ink shadow-[2px_2px_0_#0B0B0B]`
              : "border-transparent text-white/65"
          }`}
        >
          <Icon className="size-5" />
          <span className="text-[0.6rem] font-extrabold tracking-wide uppercase">
            {item.label}
          </span>
        </span>
      </Link>
    </li>
  );
}

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname.startsWith(href);
}

function MoreNavButton({
  active,
  onClick,
}: {
  active: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex w-full flex-col items-center gap-0.5 py-1">
        <span
          className={`flex flex-col items-center gap-1 rounded-lg border-[2.5px] px-3 py-1.5 transition-colors ${
            active
              ? "border-ink bg-yellow-light text-ink shadow-[2px_2px_0_#0B0B0B]"
              : "border-transparent text-white/65"
          }`}
        >
          <MoreIcon className="size-5" />
          <span className="text-[0.6rem] font-extrabold tracking-wide uppercase">More</span>
        </span>
      </button>
    </li>
  );
}

function HomeIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" />
    </svg>
  );
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M8 3.5v3M16 3.5v3M3.5 10h17" />
    </svg>
  );
}

function ActivitiesIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 4c-2 3-5 4.5-5 8a5 5 0 0 0 10 0c0-3.5-3-5-5-8Z" />
      <path d="M9.5 14.5c.8 1.2 2 2 2.5 3.5.5-1.5 1.7-2.3 2.5-3.5" />
      <path d="M8 9.5c1.2.4 2.5.5 4 .5s2.8-.1 4-.5" />
    </svg>
  );
}

function MoreIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      {[0, 1, 2].flatMap((row) =>
        [0, 1, 2].map((col) => (
          <circle
            key={`${row}-${col}`}
            cx={6 + col * 6}
            cy={6 + row * 6}
            r="1.6"
          />
        )),
      )}
    </svg>
  );
}

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
