import { z } from "zod";
import { charLimit } from "@/lib/char-limit";
import { handleProblem, normalizeHandle, normalizeSocialUrl, SOCIAL_PLATFORMS } from "@/lib/bio";
import { BIO_LAYOUTS, bioBlockSchema } from "@/lib/bio-blocks";
import { bioStyleSchema } from "@/lib/bio-style";
import { LIMITS } from "@/lib/constants";
import { PALETTE_KEYS } from "@/lib/palettes";
import { PREVIEW_WARNINGS } from "@/lib/preview-page";
import { destinationUrlSchema } from "@/features/links/schemas";

/**
 * Schemas shared by the bio editor (react-hook-form) and its server actions. `BioService` repeats
 * every rule, so these exist to give people feedback as they type, not to be the only check.
 */

export const bioHandleSchema = z
  .string()
  .trim()
  .superRefine((value, ctx) => {
    const problem = handleProblem(normalizeHandle(value));
    if (problem) ctx.addIssue({ code: "custom", message: problem });
  });

export const socialRowSchema = z
  .object({
    platform: z.enum(SOCIAL_PLATFORMS),
    value: z
      .string()
      .trim()
      .max(LIMITS.urlMaxLength, `Links can be at most ${LIMITS.urlMaxLength} characters`),
  })
  .superRefine((row, ctx) => {
    // A blank row is simply dropped on save.
    if (!row.value) return;
    const result = normalizeSocialUrl(row.platform, row.value);
    if (!result.ok) ctx.addIssue({ code: "custom", path: ["value"], message: result.error });
  });

const optionalHttpsUrl = z
  .string()
  .trim()
  .max(LIMITS.urlMaxLength)
  .refine((value) => {
    if (!value) return true;
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "Use a link that starts with https://");

/** The form keeps the address next to the id to show the picture; only the id counts. */
const uploadSchema = z.object({ id: z.uuid(), url: z.string() }).nullable().optional();

export const saveBioProfileSchema = z.object({
  handle: bioHandleSchema,
  displayName: z
    .string()
    .trim()
    .refine(
      ...charLimit(
        LIMITS.bioDisplayNameMax,
        `The name can be at most ${LIMITS.bioDisplayNameMax} characters`,
      ),
    ),
  bio: z
    .string()
    .trim()
    .refine(...charLimit(LIMITS.bioTextMax, `The bio can be at most ${LIMITS.bioTextMax} characters`)),
  avatarUrl: optionalHttpsUrl,
  avatar: uploadSchema,
  background: uploadSchema,
  theme: z.enum(PALETTE_KEYS),
  style: bioStyleSchema.optional(),
  socials: z.array(socialRowSchema).max(LIMITS.bioSocialsMax, `At most ${LIMITS.bioSocialsMax} social links`),
  showBadge: z.boolean(),
  /** Left out by the editor, which publishes on its own; see `setBioPublishedAction`. */
  isPublished: z.boolean().optional(),
  seoTitle: z
    .string()
    .trim()
    .refine(
      ...charLimit(LIMITS.bioSeoTitleMax, `The title can be at most ${LIMITS.bioSeoTitleMax} characters`),
    )
    .optional(),
  seoDescription: z
    .string()
    .trim()
    .refine(
      ...charLimit(
        LIMITS.bioSeoDescriptionMax,
        `The description can be at most ${LIMITS.bioSeoDescriptionMax} characters`,
      ),
    )
    .optional(),
  noindex: z.boolean().optional(),
  redirectBlockId: z.uuid().nullable().optional(),
});
export type SaveBioProfileInput = z.infer<typeof saveBioProfileSchema>;

export const checkBioHandleSchema = z.object({ handle: z.string().trim().max(100) });

const moment = z.iso
  .datetime()
  .nullable()
  .transform((value) => (value === null ? null : new Date(value)));

const blockOptions = {
  /** Where a link leads. */
  url: destinationUrlSchema.optional(),
  layout: z.enum(BIO_LAYOUTS).optional(),
  highlight: z.boolean().optional(),
  thumbnailId: z.uuid().nullable().optional(),
  startsAt: moment.optional(),
  endsAt: moment.optional(),
  /** `undefined` keeps the password, `null` removes it. */
  password: z
    .string()
    .min(LIMITS.passwordMin, `Passwords need at least ${LIMITS.passwordMin} characters`)
    .max(LIMITS.passwordMax, `Passwords can be at most ${LIMITS.passwordMax} characters`)
    .nullable()
    .optional(),
  warning: z.enum(PREVIEW_WARNINGS).optional(),
};

export const addBioBlockSchema = z.object({ block: bioBlockSchema, ...blockOptions });

export const updateBioBlockSchema = z.object({
  id: z.uuid(),
  block: bioBlockSchema.optional(),
  isVisible: z.boolean().optional(),
  ...blockOptions,
});

export const reorderBioBlocksSchema = z.object({ ids: z.array(z.uuid()).max(LIMITS.bioBlocksMax) });

export const removeBioBlockSchema = z.object({ id: z.uuid() });

export const bioSignUpSchema = z.object({
  handle: z.string().max(100),
  blockId: z.uuid(),
  email: z
    .string()
    .trim()
    .max(254, "Enter a valid email address")
    .pipe(z.email("Enter a valid email address")),
  consent: z.boolean(),
  website: z.string().max(500),
  captchaToken: z.string().max(4096).optional(),
});

export const removeBioSubscriberSchema = z.object({ id: z.uuid() });

/** How many items one request adds, so each stays short and the dialog can show how far it is. */
export const IMPORT_BATCH = 10;

const importLabel = z.string().trim().min(1).max(LIMITS.bioButtonLabelMax);

export const readLinktreeSchema = z.object({ address: z.string().trim().max(200) });

export const addImportedBlocksSchema = z.object({
  items: z
    .array(
      z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("heading"), label: importLabel }),
        z.object({
          kind: z.enum(["link", "embed"]),
          label: importLabel,
          url: z.string().max(LIMITS.urlMaxLength),
        }),
      ]),
    )
    .min(1)
    .max(IMPORT_BATCH),
});
