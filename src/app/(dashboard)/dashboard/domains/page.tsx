import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app-shell";
import { DomainsManager } from "@/features/domains/components/domains-manager";
import { verificationRecordName, verificationRecordValue } from "@/lib/domains";
import { env } from "@/lib/env";
import { can } from "@/lib/permissions";
import { requireSession } from "@/server/auth/session";
import { getContainer } from "@/server/container";

export const metadata: Metadata = { title: "Domains" };

export default async function DomainsPage() {
  const { actor } = await requireSession();
  const { domains } = getContainer();
  if (!domains.isEnabled || !domains.target) notFound();
  const rows = await domains.list(actor);
  const canManage = actor.role === "admin" || can(actor.workspace.role, "workspace:update");

  return (
    <>
      <PageHeader
        title="Domains"
        description="Put this workspace's short links on a domain of your own, such as go.yourbrand.com/sale. Every link also keeps working on this site's address."
      />
      <DomainsManager
        domains={rows.map((domain) => ({
          id: domain.id,
          hostname: domain.hostname,
          verified: domain.verifiedAt !== null,
          linkCount: domain.linkCount,
          rootRedirectUrl: domain.rootRedirectUrl,
          txtName: verificationRecordName(domain.hostname),
          txtValue: verificationRecordValue(domain.verificationToken),
        }))}
        target={domains.target}
        siteHost={new URL(env.SITE_URL).host}
        canManage={canManage}
      />
    </>
  );
}
