import type { Metadata } from "next";
import { PageHeader } from "@/components/app-shell";
import { Card, CardContent } from "@/components/ui/card";
import { AdminLogList, PageLinks } from "@/features/admin/components/admin-log-list";
import { requireAdminSession } from "@/server/auth/session";
import { getContainer } from "@/server/container";

export const metadata: Metadata = { title: "Admin log" };

const PAGE_SIZE = 50;

export default async function AdminLogPage({ searchParams }: PageProps<"/admin/log">) {
  const { actor } = await requireAdminSession();
  const params = await searchParams;
  const page = Math.max(1, Math.min(100_000, Number(typeof params.page === "string" ? params.page : 1) || 1));
  const log = await getContainer().admin.log(actor, { page, pageSize: PAGE_SIZE });
  return (
    <>
      <PageHeader
        title="Admin log"
        description="What administrators did on this instance: bans, roles, settings, jobs run by hand and changes to other people's links. It records administrators, not the people who use the site."
      />
      <Card>
        <CardContent>
          <AdminLogList entries={log.items} />
        </CardContent>
      </Card>
      <div className="mt-4">
        <PageLinks basePath="/admin/log" page={log.page} total={log.total} pageSize={log.pageSize} />
      </div>
    </>
  );
}
