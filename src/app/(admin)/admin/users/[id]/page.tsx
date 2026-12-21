import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { PageHeader } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminLogList } from "@/features/admin/components/admin-log-list";
import { UserModeration } from "@/features/admin/components/user-moderation";
import { KpiCard, KpiStrip } from "@/features/analytics/components/kpi-card";
import { LinksTable } from "@/features/links/components/links-table";
import { linkListParamsSchema } from "@/features/links/schemas";
import { formatDate, formatDateTime } from "@/lib/format";
import { requireAdminSession } from "@/server/auth/session";
import { getContainer } from "@/server/container";
import { NotFoundError } from "@/server/errors";

export const metadata: Metadata = { title: "User" };

const SIGN_IN_METHODS: Record<string, string> = {
  credential: "Email and password",
  google: "Google",
  github: "GitHub",
};

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex flex-wrap items-center gap-2">{children}</dd>
    </div>
  );
}

export default async function AdminUserPage({ params, searchParams }: PageProps<"/admin/users/[id]">) {
  const { actor, session } = await requireAdminSession();
  const { id } = await params;
  const filters = linkListParamsSchema.parse(await searchParams);
  const { admin, links } = getContainer();

  const view = await admin.user(actor, id).catch((error: unknown) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });
  const [linkPage, history] = await Promise.all([
    links.list(actor, {
      scope: "all",
      createdBy: id,
      search: filters.q,
      status: filters.status,
      sort: filters.sort,
      page: filters.page,
      pageSize: filters.pageSize ?? 25,
    }),
    admin.log(actor, { userId: id, pageSize: 20 }),
  ]);
  const { account, totals, bioPage } = view;
  const banned = account.banned === true;

  return (
    <>
      <p className="mb-3 text-sm">
        <Link href="/admin/users" className="text-muted-foreground underline-offset-4 hover:underline">
          ← Users
        </Link>
      </p>
      <PageHeader
        title={account.name}
        description={account.email}
        actions={
          <UserModeration
            user={{ id: account.id, name: account.name, email: account.email, role: account.role, banned }}
            isSelf={account.id === session.user.id}
          />
        }
      />

      <KpiStrip className="mb-6 sm:grid-cols-3">
        <KpiCard label="Links they made" value={totals.links} />
        <KpiCard label="Clicks on those links" value={totals.clicks} />
        <KpiCard
          label="Bio page"
          value={bioPage ? `@${bioPage.handle}` : "None"}
          hint={
            bioPage ? (
              bioPage.isPublished && !banned ? (
                <a
                  href={`/@${bioPage.handle}`}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4"
                >
                  Open the page
                </a>
              ) : banned ? (
                "Offline while the account is banned"
              ) : (
                "Not published"
              )
            ) : undefined
          }
        />
      </KpiStrip>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>
            What the admin area knows about this account. Where and when they sign in is not shown.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-5 text-sm sm:grid-cols-2 lg:grid-cols-3" data-testid="user-account">
            <Fact label="Status">
              {banned ? (
                <Badge variant="destructive">banned</Badge>
              ) : (
                <Badge variant="secondary">active</Badge>
              )}
              {banned && account.banExpires ? (
                <span className="text-muted-foreground">until {formatDateTime(account.banExpires)} UTC</span>
              ) : null}
            </Fact>
            <Fact label="Email">
              {account.emailVerified ? (
                <Badge variant="secondary">verified</Badge>
              ) : (
                <Badge variant="outline">not verified</Badge>
              )}
            </Fact>
            <Fact label="Role">
              <Badge variant={account.role === "admin" ? "default" : "outline"}>
                {account.role ?? "user"}
              </Badge>
            </Fact>
            <Fact label="Joined">{formatDate(account.createdAt)}</Fact>
            <Fact label="Signs in with">
              {account.signInMethods.length > 0
                ? account.signInMethods.map((m) => SIGN_IN_METHODS[m] ?? m).join(", ")
                : "Nothing yet"}
            </Fact>
            <Fact label="Two-factor authentication">{account.twoFactorEnabled ? "On" : "Off"}</Fact>
            {banned && account.banReason ? (
              <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                <dt className="text-muted-foreground">Ban reason</dt>
                <dd className="break-words">{account.banReason}</dd>
              </div>
            ) : null}
          </dl>
        </CardContent>
      </Card>

      <section aria-labelledby="user-links" className="mb-6 space-y-3">
        <h2 id="user-links" className="font-display text-xl">
          Links they made
        </h2>
        <Suspense>
          <LinksTable
            links={linkPage.items}
            total={linkPage.total}
            page={linkPage.page}
            pageSize={linkPage.pageSize}
            admin
          />
        </Suspense>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Admin actions on this account</CardTitle>
          <CardDescription>Bans and role changes, newest first.</CardDescription>
        </CardHeader>
        <CardContent>
          <AdminLogList entries={history.items} emptyText="No administrator has changed this account." />
          {history.total > history.items.length ? (
            <Button asChild variant="link" className="px-0">
              <Link href="/admin/log">See the whole admin log</Link>
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}
