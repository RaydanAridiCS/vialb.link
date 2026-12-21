"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getContainer } from "@/server/container";
import { authActionClient, publicActionClient } from "@/server/http/safe-action";
import {
  checkImportCodesSchema,
  destinationPreviewSchema,
  claimSchema,
  conversionsSchema,
  folderNameSchema,
  moveToFolderSchema,
  moveToWorkspaceSchema,
  previewPageSchema,
  renameFolderSchema,
  savePreviewPageSchema,
  createLinkSchema,
  emptyToNull,
  importLinksSchema,
  linkIdSchema,
  linkIdsSchema,
  publicStatsSchema,
  qrOptionsSchema,
  quickCreateSchema,
  resolveMaxClicks,
  setEnabledSchema,
  updateLinkSchema,
} from "./schemas";

function revalidateDashboard() {
  revalidatePath("/dashboard", "layout");
}

export const createLinkAction = authActionClient
  .metadata({ name: "create-link" })
  .inputSchema(createLinkSchema)
  .action(async ({ parsedInput: input, ctx }) => {
    const { links, linkPreviews } = getContainer();
    const result = await links.create(
      ctx.actor,
      {
        destinationUrl: input.destinationUrl,
        customCode: input.customCode || undefined,
        title: emptyToNull(input.title),
        tags: input.tags,
        folderId: input.folderId || null,
        domainId: input.domainId || null,
        routingRules: input.routingRules,
        cardDesign: input.cardDesign,
        pixels: input.pixels,
        expiration: {
          preset: input.expiration,
          customAt: input.expiration === "custom" && input.expiresAt ? new Date(input.expiresAt) : null,
        },
        maxClicks: resolveMaxClicks(input.accessLimit, input.maxClicks),
        password: input.password || null,
        ogTitle: emptyToNull(input.ogTitle),
        ogDescription: emptyToNull(input.ogDescription),
        ogImageUrl: emptyToNull(input.ogImageUrl),
        qrFgColor: input.qrFgColor,
        qrBgColor: input.qrBgColor,
        qrEcc: input.qrEcc,
        qrFrame: input.qrFrame,
        qrFrameText: emptyToNull(input.qrFrameText),
        qrShape: input.qrShape,
        qrLogoId: input.qrLogo?.id ?? null,
        previewInterstitial: input.previewInterstitial,
        previewPage: input.previewPage,
      },
      { ip: ctx.ip, captchaToken: input.captchaToken },
    );
    after(() => linkPreviews.keepUp(result.link.id));
    revalidateDashboard();
    return result;
  });

/** Landing-page box: signed-in users get a normal link, visitors an anonymous one (if enabled). */
export const quickCreateLinkAction = publicActionClient
  .metadata({ name: "quick-create-link" })
  .inputSchema(quickCreateSchema)
  .action(async ({ parsedInput: input, ctx }) => {
    const { links, linkPreviews } = getContainer();
    const result = await links.create(
      ctx.actor,
      { destinationUrl: input.destinationUrl },
      { ip: ctx.ip, captchaToken: input.captchaToken },
    );
    after(() => linkPreviews.keepUp(result.link.id));
    if (ctx.actor.kind === "user") revalidateDashboard();
    return { ...result, signedIn: ctx.actor.kind === "user" };
  });

export const updateLinkAction = authActionClient
  .metadata({ name: "update-link" })
  .inputSchema(updateLinkSchema)
  .action(async ({ parsedInput: input, ctx }) => {
    const { links, linkPreviews } = getContainer();
    const link = await links.update(ctx.actor, input.id, {
      destinationUrl: input.destinationUrl,
      title: emptyToNull(input.title),
      tags: input.tags,
      folderId: input.folderId || null,
      // Left out when the form had no domain field, so the link keeps the domain it has.
      domainId: input.domainId === undefined ? undefined : input.domainId || null,
      routingRules: input.routingRules,
      cardDesign: input.cardDesign,
      pixels: input.pixels,
      expiration:
        input.expiration === "keep"
          ? undefined
          : {
              preset: input.expiration,
              customAt: input.expiration === "custom" && input.expiresAt ? new Date(input.expiresAt) : null,
            },
      maxClicks: resolveMaxClicks(input.accessLimit, input.maxClicks),
      password:
        input.passwordAction === "keep"
          ? undefined
          : input.passwordAction === "remove"
            ? null
            : (input.password ?? null),
      isEnabled: input.isEnabled,
      ogTitle: emptyToNull(input.ogTitle),
      ogDescription: emptyToNull(input.ogDescription),
      ogImageUrl: emptyToNull(input.ogImageUrl),
      qrFgColor: input.qrFgColor,
      qrBgColor: input.qrBgColor,
      qrEcc: input.qrEcc,
      qrFrame: input.qrFrame,
      qrFrameText: emptyToNull(input.qrFrameText),
      qrShape: input.qrShape,
      qrLogoId: input.qrLogo?.id ?? null,
    });
    after(() => linkPreviews.keepUp(link.id));
    revalidateDashboard();
    return { link };
  });

/** What the page behind an address says about itself; `null` when this instance does not read pages. */
export const destinationPreviewAction = authActionClient
  .metadata({ name: "destination-preview" })
  .inputSchema(destinationPreviewSchema)
  .action(async ({ parsedInput, ctx }) => ({
    preview: await getContainer().linkPreviews.look(ctx.actor, parsedInput),
  }));

export const deleteLinksAction = authActionClient
  .metadata({ name: "delete-links" })
  .inputSchema(linkIdsSchema)
  .action(async ({ parsedInput, ctx }) => {
    const deleted = await getContainer().links.delete(ctx.actor, parsedInput.ids);
    revalidateDashboard();
    revalidatePath("/admin", "layout");
    return { deleted };
  });

export const setLinksEnabledAction = authActionClient
  .metadata({ name: "set-links-enabled" })
  .inputSchema(setEnabledSchema)
  .action(async ({ parsedInput, ctx }) => {
    const updated = await getContainer().links.setEnabled(ctx.actor, parsedInput.ids, parsedInput.enabled);
    revalidateDashboard();
    revalidatePath("/admin", "layout");
    return { updated };
  });

/** "Re-check now": asks the server to request the destination again and returns the fresh state. */
export const recheckLinkHealthAction = authActionClient
  .metadata({ name: "recheck-link-health" })
  .inputSchema(linkIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    const health = await getContainer().healthMonitor.checkNow(ctx.actor, parsedInput.id);
    revalidateDashboard();
    return { health };
  });

export const dismissLinkHealthAction = authActionClient
  .metadata({ name: "dismiss-link-health" })
  .inputSchema(linkIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    await getContainer().healthMonitor.dismiss(ctx.actor, parsedInput.id);
    revalidateDashboard();
    return { ok: true };
  });

export const setPreviewPageAction = authActionClient
  .metadata({ name: "set-preview-page" })
  .inputSchema(previewPageSchema)
  .action(async ({ parsedInput, ctx }) => {
    await getContainer().links.update(ctx.actor, parsedInput.id, {
      previewInterstitial: parsedInput.enabled,
    });
    revalidateDashboard();
    return { enabled: parsedInput.enabled };
  });

/** The owner's own content on the preview page. */
export const savePreviewPageAction = authActionClient
  .metadata({ name: "save-preview-page" })
  .inputSchema(savePreviewPageSchema)
  .action(async ({ parsedInput, ctx }) => {
    const link = await getContainer().links.update(ctx.actor, parsedInput.id, {
      previewPage: parsedInput.page,
    });
    revalidateDashboard();
    return { previewPage: link.previewPage };
  });

export const setConversionsAction = authActionClient
  .metadata({ name: "set-conversions" })
  .inputSchema(conversionsSchema)
  .action(async ({ parsedInput, ctx }) => {
    await getContainer().links.update(ctx.actor, parsedInput.id, { conversionsEnabled: parsedInput.enabled });
    revalidateDashboard();
    return { enabled: parsedInput.enabled };
  });

export const moveToWorkspaceAction = authActionClient
  .metadata({ name: "move-to-workspace" })
  .inputSchema(moveToWorkspaceSchema)
  .action(async ({ parsedInput, ctx }) => {
    const moved = await getContainer().links.moveToWorkspace(
      ctx.actor,
      parsedInput.ids,
      parsedInput.workspaceId,
    );
    revalidateDashboard();
    return { moved };
  });

export const createFolderAction = authActionClient
  .metadata({ name: "create-folder" })
  .inputSchema(folderNameSchema)
  .action(async ({ parsedInput, ctx }) => {
    const folder = await getContainer().folders.create(ctx.actor, parsedInput.name);
    revalidateDashboard();
    return { id: folder.id, name: folder.name };
  });

export const renameFolderAction = authActionClient
  .metadata({ name: "rename-folder" })
  .inputSchema(renameFolderSchema)
  .action(async ({ parsedInput, ctx }) => {
    const folder = await getContainer().folders.rename(ctx.actor, parsedInput.id, parsedInput.name);
    revalidateDashboard();
    return { id: folder.id, name: folder.name };
  });

export const deleteFolderAction = authActionClient
  .metadata({ name: "delete-folder" })
  .inputSchema(z.object({ id: z.uuid() }))
  .action(async ({ parsedInput, ctx }) => {
    await getContainer().folders.delete(ctx.actor, parsedInput.id);
    revalidateDashboard();
    return { ok: true };
  });

export const moveToFolderAction = authActionClient
  .metadata({ name: "move-to-folder" })
  .inputSchema(moveToFolderSchema)
  .action(async ({ parsedInput, ctx }) => {
    const moved = await getContainer().links.moveToFolder(ctx.actor, parsedInput.ids, parsedInput.folderId);
    revalidateDashboard();
    return { moved };
  });

export const setPublicStatsAction = authActionClient
  .metadata({ name: "set-public-stats" })
  .inputSchema(publicStatsSchema)
  .action(async ({ parsedInput, ctx }) => {
    const link = await getContainer().links.setPublicStats(ctx.actor, parsedInput.id, parsedInput.mode);
    revalidateDashboard();
    return { statsUrl: link.statsUrl };
  });

export const saveQrOptionsAction = authActionClient
  .metadata({ name: "save-qr-options" })
  .inputSchema(qrOptionsSchema)
  .action(async ({ parsedInput, ctx }) => {
    const link = await getContainer().links.update(ctx.actor, parsedInput.id, {
      qrFgColor: parsedInput.qrFgColor,
      qrBgColor: parsedInput.qrBgColor,
      qrEcc: parsedInput.qrEcc,
      qrFrame: parsedInput.qrFrame,
      qrFrameText: emptyToNull(parsedInput.qrFrameText),
      qrShape: parsedInput.qrShape,
      qrLogoId: parsedInput.qrLogo?.id ?? null,
    });
    revalidateDashboard();
    return { link };
  });

/** One batch of a CSV import; the browser sends the file's rows in chunks of `LIMITS.importBatchSize`. */
export const importLinksAction = authActionClient
  .metadata({ name: "import-links" })
  .inputSchema(importLinksSchema)
  .action(async ({ parsedInput, ctx }) => {
    const results = await getContainer().links.importLinks(
      ctx.actor,
      parsedInput.rows.map((row) => ({
        row: row.row,
        destinationUrl: row.url,
        customCode: row.code || undefined,
        title: emptyToNull(row.title),
        tags: row.tags,
        folder: emptyToNull(row.folder),
      })),
    );
    if (results.some((result) => result.status === "created")) revalidateDashboard();
    return { results };
  });

export const checkImportCodesAction = authActionClient
  .metadata({ name: "check-import-codes" })
  .inputSchema(checkImportCodesSchema)
  .action(async ({ parsedInput, ctx }) =>
    getContainer().links.checkImportCodes(
      ctx.actor,
      parsedInput.items.map((item) => ({ code: item.code, destinationUrl: item.url })),
    ),
  );

export const claimLinksAction = authActionClient
  .metadata({ name: "claim-links" })
  .inputSchema(claimSchema)
  .action(async ({ parsedInput, ctx }) => {
    const claimed = await getContainer().links.claim(ctx.actor, parsedInput.tokens);
    if (claimed > 0) revalidateDashboard();
    return { claimed };
  });
