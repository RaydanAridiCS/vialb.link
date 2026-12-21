import type { Metadata } from "next";
import { PageHeader } from "@/components/app-shell";
import { LinkForm } from "@/features/links/components/link-form";
import {
  loadDomains,
  loadFolders,
  loadTagSuggestions,
  requireLinkWriterPage,
} from "@/features/links/queries";
import { env } from "@/lib/env";
import { getContainer } from "@/server/container";

export const metadata: Metadata = { title: "New link" };

export default async function NewLinkPage() {
  await requireLinkWriterPage();
  const [tagSuggestions, settings, folders, domains] = await Promise.all([
    loadTagSuggestions(),
    getContainer().settings.get(),
    loadFolders(),
    loadDomains(),
  ]);
  return (
    <>
      <PageHeader title="Create a short link" description="Every field except the URL is optional." />
      <LinkForm
        siteUrl={env.SITE_URL}
        pixelsEnabled={settings.pixelsEnabled}
        branding={settings.branding}
        tagSuggestions={tagSuggestions}
        folders={folders}
        domains={domains}
        readsWebsites={getContainer().linkPreviews.isEnabled()}
      />
    </>
  );
}
