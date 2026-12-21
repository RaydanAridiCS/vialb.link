import type { Metadata } from "next";
import { PageHeader } from "@/components/app-shell";
import { LinkForm } from "@/features/links/components/link-form";
import { ConversionsCard } from "@/features/links/components/conversions-card";
import { LinkHealthCard } from "@/features/links/components/link-health-card";
import { PreviewPageCard } from "@/features/links/components/preview-page-card";
import { PublicStatsCard } from "@/features/links/components/public-stats-card";
import {
  loadDestinationPreview,
  loadDomains,
  loadFolders,
  loadOwnedLink,
  loadTagSuggestions,
  requireLinkWriterPage,
} from "@/features/links/queries";
import { env } from "@/lib/env";
import { getContainer } from "@/server/container";

export const metadata: Metadata = { title: "Edit link" };

export default async function EditLinkPage({ params }: PageProps<"/dashboard/links/[id]/edit">) {
  const { id } = await params;
  await requireLinkWriterPage();
  const { linkPreviews, settings: instance } = getContainer();
  const [link, tagSuggestions, settings, folders, domains] = await Promise.all([
    loadOwnedLink(id),
    loadTagSuggestions(),
    instance.get(),
    loadFolders(),
    loadDomains(),
  ]);
  const destination = await loadDestinationPreview(link.id);
  return (
    <>
      <PageHeader title={`Edit /${link.code}`} description={link.destinationUrl} />
      <LinkForm
        link={link}
        siteUrl={env.SITE_URL}
        pixelsEnabled={settings.pixelsEnabled}
        tagSuggestions={tagSuggestions}
        folders={folders}
        domains={domains}
        destination={destination}
        readsWebsites={linkPreviews.isEnabled()}
      />
      {/* Same column as the form above. */}
      <div className="mt-6 gap-6 lg:grid lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {settings.healthMonitorEnabled ? <LinkHealthCard link={link} /> : null}
          <PreviewPageCard link={link} pixelsEnabled={settings.pixelsEnabled} branding={settings.branding} />
          <ConversionsCard link={link} siteUrl={env.SITE_URL} />
          <PublicStatsCard link={link} />
        </div>
      </div>
    </>
  );
}
