import Link from "next/link";
import { GithubIcon, LogoWordmark } from "@/components/icons";
import { MobileNav, SiteHeaderFrame, type SiteNavLink } from "@/components/site-header-frame";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { Button } from "@/components/ui/button";
import { APP_NAME, GITHUB_URL } from "@/lib/constants";
import { env } from "@/lib/env";
import { listedPages, type FooterColumn } from "@/lib/public-pages";
import { cn } from "@/lib/utils";
import { getSession } from "@/server/auth/session";

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn(
        "flex items-center rounded-md outline-none focus-visible:ring-4 focus-visible:ring-ring/25",
        className,
      )}
    >
      <LogoWordmark className="h-6 w-auto" />
    </Link>
  );
}

/** A private copy has no pages about the product, so its menu points at the parts of the home page. */
const NAV_LINKS: SiteNavLink[] = env.MARKETING_PAGES
  ? [
      { href: "/link-in-bio", label: "Bio pages" },
      { href: "/qr-code-generator", label: "QR codes" },
      { href: "/compare", label: "Compare" },
      { href: "/guides", label: "Guides" },
      { href: "/demo", label: "Live demo" },
    ]
  : [
      { href: "/demo", label: "Live demo" },
      { href: "/#bio", label: "Bio pages" },
      { href: "/#compare", label: "Compare" },
      { href: "/#features", label: "Features" },
    ];

export async function SiteHeader() {
  // The public pages stay up without a database; the header then looks signed out.
  const session = await getSession().catch(() => null);
  return (
    <SiteHeaderFrame>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-5 lg:gap-8">
          <Logo />
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-md px-2 py-1.5 text-sm whitespace-nowrap text-foreground/70 transition-colors hover:text-foreground lg:px-3"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" asChild className="hidden lg:inline-flex">
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" aria-label="GitHub repository">
              <GithubIcon className="size-4" />
            </a>
          </Button>
          <ThemeToggle />
          {session ? (
            <>
              <Button size="sm" variant="ink" asChild className="ml-1 hidden sm:inline-flex">
                <Link href="/dashboard">Dashboard</Link>
              </Button>
              <UserMenu
                name={session.user.name}
                email={session.user.email}
                isAdmin={session.user.role === "admin"}
              />
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
                <Link href="/sign-in">Sign in</Link>
              </Button>
              <Button size="sm" variant="ink" asChild className="ml-1 hidden sm:inline-flex">
                <Link href="/sign-up">Get started</Link>
              </Button>
            </>
          )}
          <MobileNav
            links={[...NAV_LINKS, { href: GITHUB_URL, label: "GitHub", external: true }]}
            signedIn={!!session}
          />
        </div>
      </div>
    </SiteHeaderFrame>
  );
}

/** The public pages that name this column, in the order of the list. */
function footerPages(column: FooterColumn): SiteNavLink[] {
  return listedPages(env.MARKETING_PAGES).flatMap(({ path, footer }) =>
    footer?.column === column ? [{ href: path, label: footer.label }] : [],
  );
}

const FOOTER_COLUMNS: { title: string; links: SiteNavLink[] }[] = [
  {
    title: "Product",
    links: [
      ...(env.MARKETING_PAGES
        ? []
        : [
            { href: "/#bio", label: "Bio pages" },
            { href: "/#compare", label: "Compare" },
          ]),
      { href: "/#features", label: "Features" },
      ...footerPages("Product"),
    ],
  },
  { title: "Free tools", links: footerPages("Free tools") },
  { title: "Compare", links: footerPages("Compare") },
  { title: "Guides", links: footerPages("Guides") },
  {
    // Left out where the other columns need the room; the demo page itself links to all three.
    title: "Example reports",
    links: env.MARKETING_PAGES
      ? []
      : [
          { href: "/demo?scenario=menu", label: "Restaurant menu" },
          { href: "/demo?scenario=launch", label: "Product launch" },
          { href: "/demo?scenario=podcast", label: "Podcast" },
        ],
  },
  {
    title: "About",
    links: [
      { href: GITHUB_URL, label: "GitHub repository", external: true },
      { href: `${GITHUB_URL}/issues`, label: "Request a feature", external: true },
      ...(env.CONTACT_EMAIL
        ? [{ href: `mailto:${env.CONTACT_EMAIL}`, label: "Report a problem", external: true }]
        : []),
      ...footerPages("About"),
    ],
  },
].filter((column) => column.links.length > 0);

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-3 pb-10">
          <Logo />
          <p className="text-sm text-muted-foreground">
            Short links, QR codes, bio pages and click reports. Free and open source.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
          {FOOTER_COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title} className="space-y-3">
              <h2 className="text-sm font-medium">{column.title}</h2>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {column.links.map((link) => (
                  <li key={link.href}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noreferrer"
                        className="transition-colors hover:text-foreground"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link href={link.href} className="transition-colors hover:text-foreground">
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            {APP_NAME} is open source under the MIT license.{" "}
            <a className="underline underline-offset-4 hover:text-foreground" href={GITHUB_URL}>
              Source on GitHub
            </a>
          </p>
          <p>Link visitors&apos; IP addresses are never stored.</p>
        </div>
      </div>
    </footer>
  );
}
