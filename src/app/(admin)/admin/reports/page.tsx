import type { Metadata } from "next";
import { PageHeader } from "@/components/app-shell";
import { EmptyState } from "@/components/states";
import { PageLinks } from "@/features/admin/components/admin-log-list";
import { ReportCases } from "@/features/moderation/components/report-cases";
import { requireAdminSession } from "@/server/auth/session";
import { getContainer } from "@/server/container";

export const metadata: Metadata = { title: "Reports" };

const PAGE_SIZE = 20;

export default async function AdminReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const { actor, session } = await requireAdminSession();
  const params = await searchParams;
  const page = Math.max(1, Math.min(100_000, Number(typeof params.page === "string" ? params.page : 1) || 1));
  const cases = await getContainer().abuseReports.listOpen(actor, { page, pageSize: PAGE_SIZE });
  return (
    <>
      <PageHeader
        title="Reports"
        description="Links and bio pages that visitors reported, the most reported first. Nothing goes offline until you decide."
      />
      {cases.items.length > 0 ? (
        <ReportCases cases={cases.items} currentUserId={session.user.id} />
      ) : (
        <EmptyState
          testId="no-reports"
          title="Nothing to look at"
          description="When someone reports a link or a bio page, it shows up here."
        />
      )}
      <div className="mt-4">
        <PageLinks
          basePath="/admin/reports"
          page={cases.page}
          total={cases.total}
          pageSize={cases.pageSize}
        />
      </div>
    </>
  );
}
