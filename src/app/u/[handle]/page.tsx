import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { after } from "next/server";
import { cache } from "react";
import { JsonLd } from "@/components/json-ld";
import { bioCardVersion } from "@/lib/bio-card";
import { resolveLook } from "@/lib/bio-style";
import { APP_NAME } from "@/lib/constants";
import { env } from "@/lib/env";
import { profilePage } from "@/lib/structured-data";
import { BioPageView } from "@/features/bio/components/bio-page-view";
import { getContainer } from "@/server/container";
import { clientIpFrom } from "@/server/http/request-context";
import { isAnyBot } from "@/server/lib/user-agent";

// Served at /@handle: next.config.ts rewrites that path here, and the proxy sends /u/handle back to it.

const loadPage = cache((handle: string) => getContainer().bio.getPublic(handle));

export async function generateMetadata({ params }: PageProps<"/u/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  const page = await loadPage(handle);
  if (!page) return { title: "Page not found", robots: { index: false, follow: false } };
  const { title } = page.seo;
  const description = page.seo.description ?? `${page.displayName ?? `@${page.handle}`} on ${APP_NAME}`;
  // Apps keep a picture for as long as its address stays the same, so a changed page gets a new one.
  const url = `/api/bio/${page.handle}/card.png?v=${bioCardVersion(page)}`;
  const images = [{ url, width: 1200, height: 630, alt: title }];
  return {
    title,
    description,
    alternates: { canonical: `/@${page.handle}` },
    ...(page.seo.noindex ? { robots: { index: false, follow: false } } : {}),
    openGraph: { type: "profile", title, description, url: `/@${page.handle}`, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

/** The bars of the phone's browser take the colour of the page, so it fills the screen inside other apps too. */
export async function generateViewport({ params }: PageProps<"/u/[handle]">): Promise<Viewport> {
  const page = await loadPage((await params).handle);
  if (!page) return {};
  const look = resolveLook(page.theme, page.style, page.backgroundUrl !== null);
  return { themeColor: look.bg, viewportFit: "cover" };
}

export default async function PublicBioPage({ params }: PageProps<"/u/[handle]">) {
  const { handle } = await params;
  const page = await loadPage(handle);
  if (!page) notFound();
  // /@Alice and /@alice are one page.
  if (handle !== page.handle) permanentRedirect(`/@${page.handle}`);
  // Search engines and link previews keep seeing the page itself.
  const requestHeaders = await headers();
  if (page.redirectTo && !isAnyBot(requestHeaders.get("user-agent"))) redirect(page.redirectTo);

  // Copied now: the request is gone once the response has been sent.
  const visit = {
    handle: page.handle,
    ip: clientIpFrom(requestHeaders),
    headers: new Headers(requestHeaders),
  };
  after(() => getContainer().bioInsights.recordView(visit));
  const siteKey = getContainer().abuse.captchaSiteKey;
  const captcha = siteKey ? { siteKey, nonce: requestHeaders.get("x-nonce") ?? undefined } : null;
  return (
    <>
      {page.seo.noindex ? null : <JsonLd data={profilePage(env.SITE_URL, page)} />}
      <BioPageView page={page} captcha={captcha} />
    </>
  );
}
