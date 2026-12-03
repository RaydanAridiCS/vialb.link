"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContainer } from "@/server/container";
import { authActionClient, publicActionClient } from "@/server/http/safe-action";
import {
  addBioBlockSchema,
  addImportedBlocksSchema,
  bioSignUpSchema,
  checkBioHandleSchema,
  readLinktreeSchema,
  removeBioBlockSchema,
  removeBioSubscriberSchema,
  reorderBioBlocksSchema,
  saveBioProfileSchema,
  updateBioBlockSchema,
} from "./schemas";

function revalidateBio() {
  revalidatePath("/dashboard/bio");
}

export const saveBioProfileAction = authActionClient
  .metadata({ name: "save-bio-profile" })
  .inputSchema(saveBioProfileSchema)
  .action(async ({ parsedInput: input, ctx }) => {
    const profile = await getContainer().bio.saveProfile(ctx.actor, {
      handle: input.handle,
      displayName: input.displayName,
      bio: input.bio,
      avatarUrl: input.avatarUrl,
      avatarId: input.avatar && input.avatar.id,
      backgroundId: input.background && input.background.id,
      theme: input.theme,
      style: input.style,
      socials: input.socials.filter((row) => row.value.length > 0),
      showBadge: input.showBadge,
      isPublished: input.isPublished,
      seoTitle: input.seoTitle,
      seoDescription: input.seoDescription,
      noindex: input.noindex,
      redirectBlockId: input.redirectBlockId,
    });
    revalidateBio();
    return { profile };
  });

export const setBioPublishedAction = authActionClient
  .metadata({ name: "set-bio-published" })
  .inputSchema(z.object({ isPublished: z.boolean() }))
  .action(async ({ parsedInput, ctx }) => {
    const profile = await getContainer().bio.setPublished(ctx.actor, parsedInput.isPublished);
    revalidateBio();
    return { profile };
  });

export const checkBioHandleAction = authActionClient
  .metadata({ name: "check-bio-handle" })
  .inputSchema(checkBioHandleSchema)
  .action(async ({ parsedInput, ctx }) => getContainer().bio.checkHandle(ctx.actor, parsedInput.handle));

export const addBioBlockAction = authActionClient
  .metadata({ name: "add-bio-block" })
  .inputSchema(addBioBlockSchema)
  .action(async ({ parsedInput: { block, ...options }, ctx }) => {
    const added = await getContainer().bio.addBlock(ctx.actor, { ...options, ...block });
    revalidateBio();
    return { block: added };
  });

export const updateBioBlockAction = authActionClient
  .metadata({ name: "update-bio-block" })
  .inputSchema(updateBioBlockSchema)
  .action(async ({ parsedInput: { id, block, ...options }, ctx }) => {
    const updated = await getContainer().bio.updateBlock(ctx.actor, id, {
      ...options,
      ...(block ? { label: block.label, content: block.content } : {}),
    });
    revalidateBio();
    return { block: updated };
  });

export const removeBioBlockAction = authActionClient
  .metadata({ name: "remove-bio-block" })
  .inputSchema(removeBioBlockSchema)
  .action(async ({ parsedInput, ctx }) => {
    await getContainer().bio.removeBlock(ctx.actor, parsedInput.id);
    revalidateBio();
    return { removed: true };
  });

export const reorderBioBlocksAction = authActionClient
  .metadata({ name: "reorder-bio-blocks" })
  .inputSchema(reorderBioBlocksSchema)
  .action(async ({ parsedInput, ctx }) => {
    await getContainer().bio.reorderBlocks(ctx.actor, parsedInput.ids);
    revalidateBio();
    return { reordered: true };
  });

export const deleteBioPageAction = authActionClient
  .metadata({ name: "delete-bio-page" })
  .inputSchema(z.object({}))
  .action(async ({ ctx }) => {
    await getContainer().bio.deletePage(ctx.actor);
    revalidateBio();
    return { deleted: true };
  });

export const readLinktreeAction = authActionClient
  .metadata({ name: "read-linktree" })
  .inputSchema(readLinktreeSchema)
  .action(async ({ parsedInput, ctx }) => ({
    page: await getContainer().bioImport.readLinktree(ctx.actor, parsedInput.address),
  }));

export const addImportedBlocksAction = authActionClient
  .metadata({ name: "add-imported-blocks" })
  .inputSchema(addImportedBlocksSchema)
  .action(async ({ parsedInput, ctx }) => {
    const result = await getContainer().bioImport.addItems(ctx.actor, parsedInput.items);
    revalidateBio();
    return result;
  });

/** For visitors: leaves an email address on a bio page. The answer is the same for a new and a known address. */
export const bioSignUpAction = publicActionClient
  .metadata({ name: "bio-sign-up" })
  .inputSchema(bioSignUpSchema)
  .action(async ({ parsedInput, ctx }) => {
    await getContainer().bioAudience.signUp({ ...parsedInput, ip: ctx.ip });
    return { done: true };
  });

export const removeBioSubscriberAction = authActionClient
  .metadata({ name: "remove-bio-subscriber" })
  .inputSchema(removeBioSubscriberSchema)
  .action(async ({ parsedInput, ctx }) => {
    await getContainer().bioAudience.remove(ctx.actor, parsedInput.id);
    revalidateBio();
    return { removed: true };
  });
