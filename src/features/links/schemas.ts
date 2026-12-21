import { z } from "zod";
import { charLimit } from "@/lib/char-limit";
import {
  ACCESS_LIMIT_PRESETS,
  CUSTOM_CODE_PATTERN,
  DEFAULT_QR_BG,
  DEFAULT_QR_FG,
  EXPIRATION_PRESETS,
  HEX_COLOR_PATTERN,
  LIMITS,
  RESERVED_CODES,
} from "@/lib/constants";
import {
  DEFAULT_QR_ECC,
  isScannable,
  QR_ECC_LEVELS,
  QR_FRAME_TEXT_MAX,
  QR_FRAMES,
  QR_SHAPES,
} from "@/lib/qr-options";
import { PALETTE_KEYS } from "@/lib/palettes";
import { GOOGLE_TAG_PATTERN, hasPixels, META_PIXEL_PATTERN, normalizePixels } from "@/lib/pixels";
import { PREVIEW_PAGE_LIMITS, PREVIEW_WARNINGS } from "@/lib/preview-page";
import { COUNTRY_PATTERN, normalizeCountries, ROUTING_PLATFORMS, routingIssue } from "@/lib/routing";
import { CARD_HEADLINE_MAX, CARD_SUBLINE_MAX, CARD_TEMPLATES } from "@/lib/social-card";
import { isValidTag, normalizeTag } from "@/lib/tags";

/**
 * Schemas shared by the client forms (react-hook-form), server actions and
 * the REST API. Server-only rules (blocklist, own host, Safe Browsing) are
 * enforced again in the service layer.
 */

export const destinationUrlSchema = z
  .string()
  .trim()
  .min(1, "Enter a URL")
  .max(LIMITS.urlMaxLength, `URLs can be at most ${LIMITS.urlMaxLength} characters`)
  .refine((value) => {
    try {
      const url = new URL(value);
      return (url.protocol === "http:" || url.protocol === "https:") && url.hostname.length > 0;
    } catch {
      return false;
    }
  }, "Enter a valid http:// or https:// URL");

export const customCodeSchema = z
  .string()
  .trim()
  .regex(CUSTOM_CODE_PATTERN, "3-50 characters: letters, numbers, - or _")
  .refine((value) => !RESERVED_CODES.has(value.toLowerCase()), "This code is reserved");

export const hexColorSchema = z.string().regex(HEX_COLOR_PATTERN, "Use a hex color like #1A2B3C");

export const qrEccSchema = z.enum(QR_ECC_LEVELS);
export const qrFrameSchema = z.enum(QR_FRAMES);
export const qrShapeSchema = z.enum(QR_SHAPES);
/** The form keeps the address next to the id to show the picture; only the id counts. */
const qrLogoSchema = z.object({ id: z.uuid(), url: z.string() }).nullable();
/** Empty means "use the default text". */
export const qrFrameTextSchema = z
  .string()
  .trim()
  .max(QR_FRAME_TEXT_MAX, `At most ${QR_FRAME_TEXT_MAX} characters`);

/** Refuses colour pairs no scanner can read; softer problems are only warned about in the UI. */
function refineQrColors(value: { qrFgColor: string; qrBgColor: string }, ctx: z.RefinementCtx) {
  if (
    HEX_COLOR_PATTERN.test(value.qrFgColor) &&
    HEX_COLOR_PATTERN.test(value.qrBgColor) &&
    !isScannable(value.qrFgColor, value.qrBgColor)
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["qrFgColor"],
      message: "These colours are too similar to scan. Pick a darker foreground.",
    });
  }
}

export const httpsUrlSchema = z
  .string()
  .trim()
  .max(LIMITS.urlMaxLength)
  .refine((value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "Must be an https:// URL (uploads/base64 are not supported)");

/** Accepts what people type (`#Promo`, `client work`); the service stores the normalized form. */
export const tagSchema = z.string().refine((value) => isValidTag(normalizeTag(value)), {
  message: `Tags are up to ${LIMITS.tagMaxLength} letters, numbers, - or _`,
});

const tagsSchema = z.array(tagSchema).max(LIMITS.tagsPerLinkMax, `At most ${LIMITS.tagsPerLinkMax} tags`);

/** One smart-routing rule: a device, countries, or both, and where to send matching visitors. */
export const routingRuleSchema = z.object({
  platform: z.enum(ROUTING_PLATFORMS).optional(),
  countries: z
    .array(
      z
        .string()
        .trim()
        .refine(
          (value) => COUNTRY_PATTERN.test(value.toUpperCase()),
          "Use two-letter country codes such as US or FR",
        ),
    )
    .max(LIMITS.routingCountriesMax, `At most ${LIMITS.routingCountriesMax} countries per rule`)
    .optional(),
  url: destinationUrlSchema,
  variants: z
    .array(
      z.object({
        url: destinationUrlSchema,
        weight: z.number().int().min(1, "Each share is at least 1%").max(100),
        label: z.string().trim().max(LIMITS.routingVariantLabelMax).optional(),
      }),
    )
    .max(LIMITS.routingVariantsMax, `At most ${LIMITS.routingVariantsMax} destinations in a split`)
    .optional(),
});

export const routingRulesSchema = z
  .array(routingRuleSchema)
  .max(LIMITS.routingRulesMax, `At most ${LIMITS.routingRulesMax} rules`)
  .superRefine((rules, ctx) => {
    const issue = routingIssue(
      rules.map((rule) => ({ ...rule, countries: normalizeCountries(rule.countries ?? []) })),
    );
    // react-hook-form lets an error on the whole array hide the errors of its items, so a problem with
    // one rule is attached to that rule's device field, next to (not instead of) a bad URL.
    if (issue) {
      ctx.addIssue({
        code: "custom",
        message: issue.message,
        path: issue.index === null ? [] : [issue.index, "platform"],
      });
    }
  });

/** The social card studio's design: a template, a palette and two lines of text. */
export const cardDesignSchema = z.object({
  template: z.enum(CARD_TEMPLATES),
  palette: z.enum(PALETTE_KEYS),
  headline: z
    .string()
    .trim()
    .min(1, "Add a headline for the card")
    .refine(...charLimit(CARD_HEADLINE_MAX, `The headline can be at most ${CARD_HEADLINE_MAX} characters`)),
  subline: z
    .string()
    .trim()
    .refine(...charLimit(CARD_SUBLINE_MAX, `The subtitle can be at most ${CARD_SUBLINE_MAX} characters`)),
  showHost: z.boolean(),
});

/** The owner's own content on the preview page. The service trims it and checks that the picture is theirs. */
export const previewPageContentSchema = z.object({
  heading: z
    .string()
    .max(PREVIEW_PAGE_LIMITS.heading * 2)
    .nullish(),
  message: z
    .string()
    .max(PREVIEW_PAGE_LIMITS.message * 2)
    .nullish(),
  buttonText: z
    .string()
    .max(PREVIEW_PAGE_LIMITS.buttonText * 2)
    .nullish(),
  warning: z.enum(PREVIEW_WARNINGS).optional(),
  imageId: z.uuid().nullish(),
});

/** Retargeting pixel IDs as typed in the form: empty means "none", anything else must look like a real ID. */
export const pixelsSchema = z.object({
  meta: z
    .string()
    .trim()
    .refine((value) => value === "" || META_PIXEL_PATTERN.test(value), "A Meta Pixel ID is 8 to 20 digits")
    .optional(),
  google: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || GOOGLE_TAG_PATTERN.test(value.toUpperCase()),
      "A Google tag ID looks like G-XXXXXXX, AW-XXXXXXX or GTM-XXXXXXX",
    )
    .optional(),
});

const optionalText = (max: number) => z.string().trim().max(max, `At most ${max} characters`).optional();

const dateString = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid date and time");

const passwordSchema = z
  .string()
  .min(LIMITS.passwordMin, `At least ${LIMITS.passwordMin} characters`)
  .max(LIMITS.passwordMax, `At most ${LIMITS.passwordMax} characters`);

/** Shared advanced fields for create + edit forms. Strings so form state stays simple. */
const linkFieldsShape = {
  destinationUrl: destinationUrlSchema,
  title: optionalText(LIMITS.titleMax),
  tags: tagsSchema,
  /** A folder id, or an empty string for none. */
  folderId: z.string().max(50).optional(),
  /** A custom domain id, an empty string for this site, or left out to keep the link's domain. */
  domainId: z.string().max(50).optional(),
  routingRules: routingRulesSchema.optional(),
  cardDesign: cardDesignSchema.nullable().optional(),
  pixels: pixelsSchema.nullable().optional(),
  expiresAt: dateString.optional().or(z.literal("")),
  accessLimit: z.enum(ACCESS_LIMIT_PRESETS),
  maxClicks: z.string().optional(),
  ogTitle: optionalText(LIMITS.ogTitleMax),
  ogDescription: optionalText(LIMITS.ogDescriptionMax),
  ogImageUrl: httpsUrlSchema.optional().or(z.literal("")),
  qrFgColor: hexColorSchema,
  qrBgColor: hexColorSchema,
  qrEcc: qrEccSchema,
  qrFrame: qrFrameSchema,
  qrFrameText: qrFrameTextSchema,
  qrShape: qrShapeSchema,
  qrLogo: qrLogoSchema,
};

function refineLimits(
  value: { accessLimit: string; maxClicks?: string; expiration: string; expiresAt?: string },
  ctx: z.RefinementCtx,
) {
  if (value.accessLimit === "custom") {
    const n = Number(value.maxClicks);
    if (!Number.isInteger(n) || n < LIMITS.maxClicksMin || n > LIMITS.maxClicksMax) {
      ctx.addIssue({
        code: "custom",
        path: ["maxClicks"],
        message: `Enter a whole number between ${LIMITS.maxClicksMin} and ${LIMITS.maxClicksMax.toLocaleString("en-US")}`,
      });
    }
  }
  if (value.expiration === "custom" && !value.expiresAt) {
    ctx.addIssue({ code: "custom", path: ["expiresAt"], message: "Pick a date and time" });
  }
}

function refinePixelsPassword(ctx: z.RefinementCtx) {
  ctx.addIssue({
    code: "custom",
    path: ["pixels"],
    message: "Retargeting pixels can't be used on a password-protected link",
  });
}

export const createLinkSchema = z
  .object({
    ...linkFieldsShape,
    customCode: customCodeSchema.optional().or(z.literal("")),
    expiration: z.enum(EXPIRATION_PRESETS),
    password: passwordSchema.optional().or(z.literal("")),
    previewInterstitial: z.boolean().optional(),
    previewPage: previewPageContentSchema.nullish(),
    captchaToken: z.string().max(4096).optional(),
  })
  .superRefine((value, ctx) => {
    refineLimits(value, ctx);
    refineQrColors(value, ctx);
    if (value.password && hasPixels(normalizePixels(value.pixels))) refinePixelsPassword(ctx);
  });

export type CreateLinkFormValues = z.input<typeof createLinkSchema>;

export const EDIT_EXPIRATION_OPTIONS = ["keep", ...EXPIRATION_PRESETS] as const;

export const updateLinkSchema = z
  .object({
    ...linkFieldsShape,
    id: z.uuid(),
    expiration: z.enum(EDIT_EXPIRATION_OPTIONS),
    passwordAction: z.enum(["keep", "set", "remove"]),
    password: z.string().max(LIMITS.passwordMax).optional(),
    isEnabled: z.boolean(),
  })
  .superRefine((value, ctx) => {
    refineLimits(value, ctx);
    refineQrColors(value, ctx);
    if (value.passwordAction === "set" && hasPixels(normalizePixels(value.pixels))) refinePixelsPassword(ctx);
    if (value.passwordAction === "set" && !passwordSchema.safeParse(value.password ?? "").success) {
      ctx.addIssue({
        code: "custom",
        path: ["password"],
        message: `Password must be ${LIMITS.passwordMin}-${LIMITS.passwordMax} characters`,
      });
    }
  });

export type UpdateLinkFormValues = z.input<typeof updateLinkSchema>;

export const quickCreateSchema = z.object({
  destinationUrl: destinationUrlSchema,
  captchaToken: z.string().max(4096).optional(),
});

export const linkIdsSchema = z.object({ ids: z.array(z.uuid()).min(1).max(500) });
export const setEnabledSchema = linkIdsSchema.extend({ enabled: z.boolean() });
export const linkIdSchema = z.object({ id: z.uuid() });

export const folderNameSchema = z.object({ name: z.string().max(LIMITS.folderNameMax * 3) });
export const renameFolderSchema = folderNameSchema.extend({ id: z.uuid() });
export const moveToFolderSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(500),
  /** A folder id, or `null` to take the links out of their folder. */
  folderId: z.uuid().nullable(),
});

export const moveToWorkspaceSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(LIMITS.moveLinksMax),
  workspaceId: z.uuid(),
});

export const previewPageSchema = z.object({ id: z.uuid(), enabled: z.boolean() });
export const savePreviewPageSchema = z.object({ id: z.uuid(), page: previewPageContentSchema });

export const conversionsSchema = z.object({ id: z.uuid(), enabled: z.boolean() });

export const destinationPreviewSchema = z.object({
  url: destinationUrlSchema,
  /** The saved link this is for, so what was read is kept with it. */
  linkId: z.uuid().optional(),
  /** Ask the website even when it was read a moment ago. */
  again: z.boolean().optional(),
});

export const publicStatsSchema = z.object({
  id: z.uuid(),
  mode: z.enum(["enable", "rotate", "disable"]),
});

export const claimSchema = z.object({ tokens: z.array(z.string().min(16).max(64)).max(100) });

export const linkListParamsSchema = z.object({
  q: z.string().trim().max(200).optional().catch(undefined),
  tag: z.string().trim().max(LIMITS.tagMaxLength).optional().catch(undefined),
  status: z.enum(["all", "active", "expired", "disabled", "protected"]).optional().catch(undefined),
  health: z.literal("attention").optional().catch(undefined),
  folder: z.string().max(50).optional().catch(undefined),
  sort: z.enum(["created_desc", "created_asc", "clicks_desc", "clicks_asc"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(100000).optional().catch(undefined),
  pageSize: z.coerce.number().int().min(5).max(LIMITS.pageSizeMax).optional().catch(undefined),
});

export const DEFAULT_LINK_FORM: CreateLinkFormValues = {
  destinationUrl: "",
  customCode: "",
  title: "",
  tags: [],
  folderId: "",
  domainId: "",
  routingRules: [],
  cardDesign: null,
  pixels: null,
  expiration: "never",
  expiresAt: "",
  accessLimit: "unlimited",
  maxClicks: "",
  password: "",
  ogTitle: "",
  ogDescription: "",
  ogImageUrl: "",
  qrFgColor: DEFAULT_QR_FG,
  qrBgColor: DEFAULT_QR_BG,
  qrEcc: DEFAULT_QR_ECC,
  qrFrame: "none",
  qrFrameText: "",
  qrShape: "square" as const,
  qrLogo: null,
};

/** Converts the access-limit preset fields into a concrete limit. */
export function resolveMaxClicks(accessLimit: string, maxClicks?: string): number | null {
  if (accessLimit === "unlimited") return null;
  if (accessLimit === "custom") return Number(maxClicks);
  return Number(accessLimit);
}

export function emptyToNull(value: string | undefined | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/**
 * CSV import payloads. The client already validated these rows, but nothing here is trusted: the
 * limits only bound the request size, and `LinkService.importLinks` applies the real rules per row
 * so one bad row becomes a row error instead of failing the whole batch.
 */
const importRowShape = z.object({
  row: z.number().int().min(1).max(10_000_000),
  url: z.string().max(LIMITS.urlMaxLength * 2),
  title: z.string().max(LIMITS.titleMax * 5),
  code: z.string().max(200),
  tags: z.array(z.string().max(200)).max(LIMITS.tagsPerLinkMax * 5),
  folder: z
    .string()
    .max(LIMITS.folderNameMax * 3)
    .optional(),
});

export const importLinksSchema = z.object({
  rows: z.array(importRowShape).min(1).max(LIMITS.importBatchSize),
});

export const checkImportCodesSchema = z.object({
  items: z
    .array(z.object({ code: z.string().min(1).max(200), url: z.string().max(LIMITS.urlMaxLength * 2) }))
    .max(LIMITS.importMaxRows),
});

export const qrOptionsSchema = z
  .object({
    id: z.uuid(),
    qrFgColor: hexColorSchema,
    qrBgColor: hexColorSchema,
    qrEcc: qrEccSchema,
    qrFrame: qrFrameSchema,
    qrFrameText: qrFrameTextSchema,
    qrShape: qrShapeSchema,
    qrLogo: qrLogoSchema,
  })
  .superRefine(refineQrColors);
