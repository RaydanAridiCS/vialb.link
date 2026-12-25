"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  /** Match only the exact path (for index routes like /dashboard). */
  exact?: boolean;
  /** How many things wait there; nothing is shown for zero. */
  waiting?: number;
}

/** The icon fades in and out as the "on its way" signal while the next page loads. */
function NavLabel({ label, icon }: { label: string; icon: ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <>
      <span aria-hidden className={cn("[&_svg]:size-[1.1rem]", pending && "animate-pulse")}>
        {icon}
      </span>
      {label}
    </>
  );
}

export function AppNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);

  // On phones the list scrolls sideways: keep the current section in view.
  useEffect(() => {
    const bar = nav.current;
    const current = bar?.querySelector<HTMLElement>('[aria-current="page"]');
    if (bar && current) bar.scrollLeft = current.offsetLeft - (bar.clientWidth - current.clientWidth) / 2;
  }, [pathname]);

  return (
    <nav
      ref={nav}
      aria-label="Sections"
      className="relative -mx-1 flex [scrollbar-width:none] gap-1 overflow-x-auto p-1 lg:flex-col"
    >
      {items.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-[0.95rem] whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring lg:gap-3 lg:py-2.5",
              active
                ? "bg-stage-foreground font-semibold text-stage"
                : "text-muted-foreground hover:bg-card hover:text-foreground",
            )}
          >
            <NavLabel label={item.label} icon={item.icon} />
            {item.waiting ? (
              <span className="rounded-md bg-primary px-1.5 py-0.5 text-xs leading-none font-semibold text-primary-foreground tabular-nums lg:ms-auto">
                {item.waiting}
                <span className="sr-only"> waiting</span>
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
