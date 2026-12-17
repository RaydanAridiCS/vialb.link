import { Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/site-shell";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { AppNav, type NavItem } from "@/components/app-nav";
import { Button } from "@/components/ui/button";
import { WorkspaceSwitcher, type WorkspaceOption } from "@/features/workspaces/components/workspace-switcher";

/** Authenticated application chrome shared by the dashboard and admin areas. */
export function AppShell({
  user,
  items,
  children,
  showNewLink = false,
  workspace,
}: {
  user: { name: string; email: string; isAdmin: boolean };
  items: NavItem[];
  children: ReactNode;
  showNewLink?: boolean;
  /** The workspace being shown and the others the person can switch to. */
  workspace?: { current: WorkspaceOption; options: WorkspaceOption[] };
}) {
  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      {/* A bar on phones, a column beside the page on large screens: one piece, so nothing is on the page twice. */}
      <header className="on-stage sticky top-0 z-40 flex flex-wrap items-center gap-x-2 bg-stage px-4 text-foreground sm:px-6 lg:h-svh lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-5 lg:overflow-y-auto lg:px-4 lg:py-5">
        <div className="flex h-14 items-center lg:h-auto lg:px-2 lg:py-1">
          <Logo />
        </div>
        <div className="ml-auto flex items-center gap-1.5 lg:ml-0 lg:flex-col lg:items-stretch lg:gap-2">
          {workspace ? <WorkspaceSwitcher {...workspace} /> : null}
          {showNewLink ? (
            <Button size="sm" asChild className="lg:h-10">
              <Link href="/dashboard/links/new">
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">Create link</span>
              </Link>
            </Button>
          ) : null}
        </div>
        <div className="order-last w-full min-w-0 pb-1.5 lg:order-none lg:pb-0">
          <AppNav items={items} />
        </div>
        <div className="flex items-center gap-1 lg:mt-auto lg:border-t lg:pt-3">
          <UserMenu {...user} inSidebar />
          <ThemeToggle />
        </div>
      </header>
      <div className="flex min-w-0 flex-col max-lg:min-h-[calc(100svh-6.5rem)]">
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 outline-none sm:px-6 sm:py-9 lg:px-10"
        >
          {children}
        </main>
        <footer className="border-t">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 text-xs text-muted-foreground sm:px-6 lg:px-10">
            <span>Times are shown in UTC.</span>
            <nav aria-label="Footer" className="flex gap-4">
              <Link href="/docs/api" className="hover:text-foreground">
                API reference
              </Link>
              <Link href="/terms" className="hover:text-foreground">
                Terms
              </Link>
              <Link href="/privacy" className="hover:text-foreground">
                Privacy
              </Link>
            </nav>
          </div>
        </footer>
      </div>
    </div>
  );
}

export { PageHeader } from "@/components/page-header";
