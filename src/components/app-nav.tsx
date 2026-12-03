"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export interface NavItem {
  href: string;
  label: string;
  /** Match only the exact path (for index routes like /dashboard). */
  exact?: boolean;
}

/** The underline doubles as the "on its way" signal while the next page loads. */
function NavLabel({ label, active }: { label: string; active: boolean }) {
  const { pending } = useLinkStatus();
  return (
    <>
      {label}
      <span
        aria-hidden
        className={cn(
          "absolute inset-x-0 bottom-0 h-0.5",
          active ? "bg-primary" : "bg-transparent group-hover:bg-border",
          pending && "animate-pulse bg-primary/60",
        )}
      />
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
    <nav ref={nav} aria-label="Sections" className="relative flex gap-5 overflow-x-auto">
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
              "group relative py-2.5 text-sm whitespace-nowrap transition-colors outline-none focus-visible:text-foreground focus-visible:underline focus-visible:underline-offset-4 lg:flex lg:h-16 lg:items-center lg:py-0",
              active ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <NavLabel label={item.label} active={active} />
          </Link>
        );
      })}
    </nav>
  );
}
