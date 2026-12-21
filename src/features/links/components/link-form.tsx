"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, PanelTop, QrCode, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { toast } from "sonner";
import type { UploadedImage } from "@/components/image-upload";
import { UnsavedGuard } from "@/components/unsaved-guard";
import { toIso, toLocalInput } from "@/lib/datetime-local";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { actionMessage, type ActionError } from "@/lib/action-error";
import type { InstanceBranding } from "@/lib/branding";
import {
  ACCESS_LIMIT_PRESET_LABELS,
  ACCESS_LIMIT_PRESETS,
  DEFAULT_QR_BG,
  DEFAULT_QR_FG,
  EXPIRATION_PRESET_LABELS,
  EXPIRATION_PRESETS,
  LIMITS,
  type AccessLimitPreset,
  type ExpirationPreset,
} from "@/lib/constants";
import { domainBaseUrl } from "@/lib/domains";
import { formatDateTime, formatNumber } from "@/lib/format";
import {
  DEFAULT_QR_ECC,
  QR_FRAME_LABELS,
  QR_SHAPE_LABELS,
  type QrEcc,
  type QrFrame,
  type QrShape,
} from "@/lib/qr-options";
import type { RoutingRule } from "@/lib/routing";
import type { CardDesign } from "@/lib/social-card";
import type { LinkDto } from "@/server/services/dto";
import type { DestinationPreviewDto } from "@/server/services/link-preview.service";
import { createLinkAction, updateLinkAction } from "../actions";
import { createLinkSchema, updateLinkSchema } from "../schemas";
import { sharedLook } from "../share-picture";
import { useDestinationPreview } from "../use-destination-preview";
import { LinkFormPreview } from "./link-form-preview";
import { OptionGroup } from "./option-group";
import { PixelsSection } from "./pixels-section";
import { EMPTY_PREVIEW_PAGE, PreviewPageFields, previewInputFrom } from "./preview-page-fields";
import { QrControls } from "./qr-controls";
import { RoutingRules } from "./routing-rules";
import { SocialCardStudio } from "./social-card-studio";
import { TagsInput } from "./tags-input";
import { UtmBuilder } from "./utm-builder";

export interface LinkFormValues {
  id: string;
  destinationUrl: string;
  customCode: string;
  title: string;
  tags: string[];
  /** A folder id, or an empty string for none. */
  folderId: string;
  /** A custom domain id, or an empty string for this site's address. */
  domainId: string;
  routingRules: RoutingRule[];
  cardDesign: CardDesign | null;
  /** Empty strings mean "none". */
  pixels: { meta: string; google: string };
  expiration: ExpirationPreset | "keep";
  expiresAt: string;
  accessLimit: AccessLimitPreset;
  maxClicks: string;
  password: string;
  passwordAction: "keep" | "set" | "remove";
  isEnabled: boolean;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
  qrFgColor: string;
  qrBgColor: string;
  qrEcc: QrEcc;
  qrFrame: QrFrame;
  qrFrameText: string;
  qrShape: QrShape;
  qrLogo: UploadedImage | null;
}

interface MessageNode {
  message?: string;
}
type RoutingFieldErrors = MessageNode & {
  root?: MessageNode;
  [index: number]:
    | {
        platform?: MessageNode;
        url?: MessageNode;
        countries?: MessageNode & { [index: number]: MessageNode | undefined };
      }
    | undefined;
};

/** Flattens react-hook-form's nested errors for the routing editor: one message per rule, plus one for the set. */
function routingErrorMessages(errors: unknown): { rows: (string | undefined)[]; root?: string } {
  const e = errors as RoutingFieldErrors | undefined;
  if (!e) return { rows: [] };
  const rows: (string | undefined)[] = [];
  for (let i = 0; i < LIMITS.routingRulesMax; i++) {
    const rule = e[i];
    const messages = [
      rule?.platform?.message,
      rule?.countries?.message ?? rule?.countries?.[0]?.message,
      rule?.url?.message,
    ].filter(Boolean);
    rows[i] = messages.length > 0 ? messages.join(" ") : undefined;
  }
  return { rows, root: e.message ?? e.root?.message };
}

function defaultsFor(link?: LinkDto): LinkFormValues {
  const presetLimit = link?.maxClicks == null ? "unlimited" : String(link.maxClicks);
  const isPreset =
    (ACCESS_LIMIT_PRESETS as readonly string[]).includes(presetLimit) && presetLimit !== "custom";
  return {
    id: link?.id ?? "",
    destinationUrl: link?.destinationUrl ?? "",
    customCode: "",
    title: link?.title ?? "",
    tags: link?.tags ?? [],
    folderId: link?.folder?.id ?? "",
    domainId: link?.domain?.id ?? "",
    routingRules: link?.routingRules ?? [],
    cardDesign: link?.cardDesign ?? null,
    pixels: { meta: link?.pixels?.meta ?? "", google: link?.pixels?.google ?? "" },
    expiration: link ? "keep" : "never",
    expiresAt: toLocalInput(link?.expiresAt ?? null),
    accessLimit: (isPreset ? presetLimit : "custom") as AccessLimitPreset,
    maxClicks: isPreset ? "" : String(link?.maxClicks ?? ""),
    password: "",
    passwordAction: "keep",
    isEnabled: link?.isEnabled ?? true,
    ogTitle: link?.ogTitle ?? "",
    ogDescription: link?.ogDescription ?? "",
    ogImageUrl: link?.ogImageUrl ?? "",
    qrFgColor: link?.qrFgColor ?? DEFAULT_QR_FG,
    qrBgColor: link?.qrBgColor ?? DEFAULT_QR_BG,
    qrEcc: link?.qrEcc ?? DEFAULT_QR_ECC,
    qrFrame: link?.qrFrame ?? "none",
    qrFrameText: link?.qrFrameText ?? "",
    qrShape: link?.qrShape ?? "square",
    qrLogo: link?.qrLogoId && link.qrLogoUrl ? { id: link.qrLogoId, url: link.qrLogoUrl } : null,
  };
}

export function LinkForm({
  link,
  siteUrl,
  pixelsEnabled = false,
  tagSuggestions,
  folders = [],
  domains = [],
  branding = {},
  destination = null,
  readsWebsites = false,
}: {
  link?: LinkDto;
  siteUrl: string;
  /** Whether the instance lets links use retargeting pixels. */
  pixelsEnabled?: boolean;
  /** Tags the user already has, offered while typing. */
  tagSuggestions?: string[];
  /** The workspace's folders. */
  folders?: { id: string; name: string }[];
  /** The workspace's verified custom domains. Without any, links use this site's address and no field shows. */
  domains?: { id: string; hostname: string }[];
  /** The instance's look, for the preview of the preview page. */
  branding?: InstanceBranding;
  /** What is already known about the page behind a saved link. */
  destination?: DestinationPreviewDto | null;
  /** Whether this instance reads the pages behind links for their title and picture. */
  readsWebsites?: boolean;
}) {
  const router = useRouter();
  const mode = link ? "edit" : "create";
  const form = useForm<LinkFormValues>({
    resolver: zodResolver(
      mode === "create" ? createLinkSchema : updateLinkSchema,
    ) as unknown as Resolver<LinkFormValues>,
    defaultValues: defaultsFor(link),
  });
  // Every default is filled in, so nothing here is missing.
  const values = useWatch({ control: form.control }) as LinkFormValues;
  const { expiration, accessLimit, passwordAction, customCode, destinationUrl } = values;
  const { errors } = form.formState;

  // Only when creating: existing links have their own card, with a switch that saves at once.
  const [showPreview, setShowPreview] = useState(false);
  const [previewDraft, setPreviewDraft] = useState(EMPTY_PREVIEW_PAGE);

  const onError = ({ error }: { error: { serverError?: ActionError } }) => {
    toast.error(actionMessage(error, "Please check the form for errors"));
    const { field, message } = error.serverError ?? {};
    if (field && message && field in form.getValues())
      form.setError(field as keyof LinkFormValues, { message }, { shouldFocus: true });
  };
  const create = useAction(createLinkAction, {
    onSuccess: ({ data }) => {
      if (!data) return;
      toast.success("Link created", { description: data.link.shortUrl });
      router.push(`/dashboard/links/${data.link.id}`);
    },
    onError,
  });
  const update = useAction(updateLinkAction, {
    onSuccess: ({ data }) => {
      if (!data) return;
      toast.success("Link updated");
      router.push(`/dashboard/links/${data.link.id}`);
      router.refresh();
    },
    onError,
  });
  const pending = create.isPending || update.isPending;
  // After a successful save the page is on its way out, so there is nothing left to warn about.
  const unsaved =
    (form.formState.isDirty || showPreview) && !pending && !create.hasSucceeded && !update.hasSucceeded;

  function onSubmit(values: LinkFormValues) {
    const shared = {
      destinationUrl: values.destinationUrl,
      title: values.title,
      tags: values.tags,
      folderId: values.folderId,
      // Only sent when the field is shown, so a link keeps its domain while custom domains are off.
      domainId: domains.length > 0 ? values.domainId : undefined,
      routingRules: values.routingRules,
      cardDesign: values.cardDesign,
      pixels: values.pixels,
      expiresAt: values.expiration === "custom" ? toIso(values.expiresAt) : undefined,
      accessLimit: values.accessLimit,
      maxClicks: values.maxClicks,
      ogTitle: values.ogTitle,
      ogDescription: values.ogDescription,
      ogImageUrl: values.ogImageUrl,
      qrFgColor: values.qrFgColor,
      qrBgColor: values.qrBgColor,
      qrEcc: values.qrEcc,
      qrFrame: values.qrFrame,
      qrFrameText: values.qrFrame === "badge" ? values.qrFrameText : "",
      qrShape: values.qrShape,
      qrLogo: values.qrLogo,
    };
    if (mode === "create") {
      create.execute({
        ...shared,
        customCode: values.customCode,
        expiration: values.expiration === "keep" ? "never" : values.expiration,
        password: values.password,
        previewInterstitial: showPreview,
        previewPage: showPreview ? previewInputFrom(previewDraft) : null,
      });
    } else {
      update.execute({
        ...shared,
        id: values.id,
        expiration: values.expiration,
        passwordAction: values.passwordAction,
        password: values.password,
        isEnabled: values.isEnabled,
      });
    }
  }

  const hasPassword =
    mode === "create"
      ? Boolean(values.password)
      : link?.hasPassword
        ? passwordAction !== "remove"
        : passwordAction === "set";

  const limits = [
    expiration === "keep"
      ? link?.expiresAt && `Expires ${formatDateTime(link.expiresAt)} UTC`
      : expiration === "custom"
        ? "Expires on a date"
        : expiration !== "never" && `Expires after ${EXPIRATION_PRESET_LABELS[expiration]}`,
    accessLimit === "custom"
      ? values.maxClicks && `${formatNumber(Number(values.maxClicks))} visits`
      : accessLimit !== "unlimited" && ACCESS_LIMIT_PRESET_LABELS[accessLimit],
    hasPassword && "password",
  ]
    .filter(Boolean)
    .join(", ")
    .replace(/^./, (first) => first.toUpperCase());
  const qrDesign = [
    (values.qrFgColor.toUpperCase() !== DEFAULT_QR_FG || values.qrBgColor.toUpperCase() !== DEFAULT_QR_BG) &&
      "own colours",
    values.qrShape !== "square" && QR_SHAPE_LABELS[values.qrShape].toLowerCase(),
    values.qrLogo && "a logo",
    values.qrFrame !== "none" && QR_FRAME_LABELS[values.qrFrame].toLowerCase(),
  ]
    .filter(Boolean)
    .join(", ")
    .replace(/^./, (first) => first.toUpperCase());

  const chosenDomain = domains.find((domain) => domain.id === values.domainId);
  const baseUrl = chosenDomain ? domainBaseUrl(chosenDomain.hostname) : siteUrl;
  const previewUrl =
    link && domains.length === 0 ? link.shortUrl : `${baseUrl}/${link?.code ?? (customCode || "your-code")}`;

  const warning = link ? link.previewPage?.warning : showPreview ? previewDraft.warning : "none";
  const discretion = hasPassword ? "password" : (warning ?? "none") !== "none" ? "warning" : null;
  const website = useDestinationPreview({
    url: destinationUrl,
    linkId: link?.id,
    initial: destination,
    enabled: readsWebsites && discretion === null,
  });
  const look = sharedLook({
    values,
    destination: website.preview,
    discretion,
    siteHost: new URL(baseUrl).host,
    code: new URL(previewUrl).pathname.slice(1),
  });

  return (
    <Form {...form}>
      <UnsavedGuard dirty={unsaved} />
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_21rem] [&>*]:min-w-0">
          <div className="space-y-5">
            <Card>
              <CardContent className="space-y-5">
                <FormField
                  control={form.control}
                  name="destinationUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Long URL</FormLabel>
                      <FormControl>
                        <Input
                          type="url"
                          placeholder="https://example.com/a/very/long/path"
                          autoFocus={!link}
                          className="h-12 text-base md:text-base"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {domains.length > 0 ? (
                  <FormField
                    control={form.control}
                    name="domainId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel htmlFor="link-domain">Domain</FormLabel>
                        <Select
                          value={field.value || "site"}
                          onValueChange={(value) => field.onChange(value === "site" ? "" : value)}
                        >
                          <FormControl>
                            <SelectTrigger id="link-domain" className="w-full" data-testid="link-domain">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="site">{new URL(siteUrl).host}</SelectItem>
                            {domains.map((domain) => (
                              <SelectItem key={domain.id} value={domain.id}>
                                {domain.hostname}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          {mode === "edit"
                            ? "Moving the link off a custom domain stops its address there. It always works on this site too."
                            : "Where the short link lives. It always works on this site too."}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}
                {mode === "create" ? (
                  <FormField
                    control={form.control}
                    name="customCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Custom code (optional)</FormLabel>
                        <div className="flex items-center">
                          <span className="flex h-12 items-center rounded-l-lg border border-r-0 border-input bg-muted px-3.5 text-base text-muted-foreground">
                            {baseUrl.replace(/^https?:\/\//, "")}/
                          </span>
                          <FormControl>
                            <Input
                              className="h-12 rounded-l-none text-base font-semibold md:text-base"
                              placeholder="launch-2026"
                              {...field}
                            />
                          </FormControl>
                        </div>
                        <FormDescription>
                          3–50 letters, numbers, - or _. Case-sensitive and permanent.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    The short link stays{" "}
                    <span className="font-semibold text-foreground">
                      {previewUrl.replace(/^https?:\/\//, "")}
                    </span>
                    . Codes can&apos;t be changed.
                  </p>
                )}
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Title (optional)</FormLabel>
                      <FormControl>
                        <Input
                          maxLength={LIMITS.titleMax}
                          placeholder="Spring campaign landing page"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="tags"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor="link-tags">Tags (optional)</FormLabel>
                      <TagsInput
                        id="link-tags"
                        value={field.value}
                        onChange={field.onChange}
                        suggestions={tagSuggestions}
                      />
                      <FormDescription>
                        Group links to filter them later. Press Enter or comma to add; up to{" "}
                        {LIMITS.tagsPerLinkMax} tags of letters, numbers, - or _.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {folders.length > 0 ? (
                  <FormField
                    control={form.control}
                    name="folderId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel htmlFor="link-folder">Folder (optional)</FormLabel>
                        <Select
                          value={field.value || "none"}
                          onValueChange={(value) => field.onChange(value === "none" ? "" : value)}
                        >
                          <FormControl>
                            <SelectTrigger id="link-folder" className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none">No folder</SelectItem>
                            {folders.map((folder) => (
                              <SelectItem key={folder.id} value={folder.id}>
                                {folder.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}
                {mode === "edit" ? (
                  <FormField
                    control={form.control}
                    name="isEnabled"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between rounded-lg border p-3">
                        <div>
                          <FormLabel>Enabled</FormLabel>
                          <FormDescription>
                            Disabled links show a &quot;link disabled&quot; page.
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                ) : null}
              </CardContent>
            </Card>

            <div className="divide-y overflow-hidden rounded-xl border bg-card shadow-paper">
              <OptionGroup
                icon={ShieldCheck}
                title="Limits and protection"
                hint="An end date, a number of visits or a password"
                summary={limits}
                invalid={Boolean(
                  errors.expiration ??
                  errors.expiresAt ??
                  errors.accessLimit ??
                  errors.maxClicks ??
                  errors.password,
                )}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="expiration"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Expiration</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {mode === "edit" ? (
                              <SelectItem value="keep">
                                Keep current (
                                {link?.expiresAt ? `${formatDateTime(link.expiresAt)} UTC` : "never"})
                              </SelectItem>
                            ) : null}
                            {EXPIRATION_PRESETS.map((preset) => (
                              <SelectItem key={preset} value={preset}>
                                {EXPIRATION_PRESET_LABELS[preset]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {expiration === "custom" ? (
                    <FormField
                      control={form.control}
                      name="expiresAt"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Expires at</FormLabel>
                          <FormControl>
                            <Input type="datetime-local" {...field} />
                          </FormControl>
                          <FormDescription>Your local time. At most 1 year ahead.</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ) : (
                    <div className="hidden sm:block" />
                  )}
                  <FormField
                    control={form.control}
                    name="accessLimit"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Access limit</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {ACCESS_LIMIT_PRESETS.map((preset) => (
                              <SelectItem key={preset} value={preset}>
                                {ACCESS_LIMIT_PRESET_LABELS[preset]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {link ? <FormDescription>Used so far: {link.clickCount}</FormDescription> : null}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {accessLimit === "custom" ? (
                    <FormField
                      control={form.control}
                      name="maxClicks"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Maximum visits</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min={1}
                              max={LIMITS.maxClicksMax}
                              inputMode="numeric"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ) : (
                    <div className="hidden sm:block" />
                  )}

                  {mode === "edit" ? (
                    <FormField
                      control={form.control}
                      name="passwordAction"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel>Password</FormLabel>
                          <FormControl>
                            <RadioGroup
                              value={field.value}
                              onValueChange={field.onChange}
                              className="flex flex-wrap gap-4"
                            >
                              {(
                                [
                                  ["keep", link?.hasPassword ? "Keep current password" : "No password"],
                                  ["set", link?.hasPassword ? "Change password" : "Add a password"],
                                  ...(link?.hasPassword ? [["remove", "Remove password"] as const] : []),
                                ] as const
                              ).map(([value, label]) => (
                                <label key={value} className="flex items-center gap-2 text-sm">
                                  <RadioGroupItem value={value} /> {label}
                                </label>
                              ))}
                            </RadioGroup>
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  ) : null}
                  {mode === "create" || passwordAction === "set" ? (
                    <FormField
                      control={form.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel>{mode === "create" ? "Password (optional)" : "New password"}</FormLabel>
                          <FormControl>
                            <Input
                              type="password"
                              autoComplete="new-password"
                              maxLength={LIMITS.passwordMax}
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            Visitors must enter it before being redirected. Link previews never reveal the
                            destination.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ) : null}
                </div>
              </OptionGroup>

              <UtmBuilder
                destinationUrl={destinationUrl}
                onApply={(url) =>
                  form.setValue("destinationUrl", url, { shouldDirty: true, shouldValidate: true })
                }
              />

              <FormField
                control={form.control}
                name="routingRules"
                render={({ field }) => {
                  const { rows, root } = routingErrorMessages(form.formState.errors.routingRules);
                  return (
                    <RoutingRules
                      initial={field.value}
                      onChange={field.onChange}
                      destinationUrl={destinationUrl}
                      errors={rows}
                      error={root}
                    />
                  );
                }}
              />

              {mode === "create" ? (
                <OptionGroup
                  testId="create-preview-page"
                  icon={PanelTop}
                  title="Preview page"
                  hint="Show visitors where the link goes first"
                  summary={showPreview ? "Shown before the link opens" : null}
                >
                  <p className="text-sm text-muted-foreground">
                    Show visitors where the link goes, with a Continue button, instead of redirecting at once.
                  </p>
                  <div className="flex items-center justify-between gap-4">
                    <Label htmlFor="create-preview-switch">Show a preview before redirecting</Label>
                    <Switch
                      id="create-preview-switch"
                      checked={showPreview}
                      onCheckedChange={setShowPreview}
                    />
                  </div>
                  {showPreview ? (
                    <PreviewPageFields
                      value={previewDraft}
                      onChange={setPreviewDraft}
                      destination={destinationUrl}
                      code={customCode || "your-code"}
                      branding={branding}
                      disabled={pending}
                    />
                  ) : null}
                </OptionGroup>
              ) : null}

              <PixelsSection form={form} enabled={pixelsEnabled} />

              <SocialCardStudio
                form={form}
                siteUrl={siteUrl}
                link={link}
                look={look}
                destination={readsWebsites ? website : null}
                discretion={discretion}
              />

              <OptionGroup
                icon={QrCode}
                title="QR code design"
                hint="Colours, shape, your logo and a frame"
                summary={qrDesign}
                invalid={Boolean(errors.qrFgColor ?? errors.qrBgColor ?? errors.qrFrameText)}
              >
                <QrControls
                  idPrefix="link-qr"
                  value={{
                    fg: values.qrFgColor,
                    bg: values.qrBgColor,
                    ecc: values.qrEcc,
                    frame: values.qrFrame,
                    frameText: values.qrFrameText ?? "",
                    shape: values.qrShape,
                    logo: values.qrLogo,
                  }}
                  onChange={(patch) => {
                    const options = { shouldDirty: true, shouldValidate: true } as const;
                    if (patch.fg !== undefined) form.setValue("qrFgColor", patch.fg, options);
                    if (patch.bg !== undefined) form.setValue("qrBgColor", patch.bg, options);
                    if (patch.ecc !== undefined) form.setValue("qrEcc", patch.ecc, options);
                    if (patch.frame !== undefined) form.setValue("qrFrame", patch.frame, options);
                    if (patch.frameText !== undefined) form.setValue("qrFrameText", patch.frameText, options);
                    if (patch.shape !== undefined) form.setValue("qrShape", patch.shape, options);
                    if (patch.logo !== undefined) form.setValue("qrLogo", patch.logo, options);
                  }}
                />
              </OptionGroup>
            </div>
          </div>

          <LinkFormPreview values={values} shortUrl={previewUrl} look={look} />
        </div>
        {/* In view however long the form is. Outside the grid, because a sticky grid item cannot leave its row. */}
        <div
          data-save-bar
          className="sticky bottom-0 z-30 -mx-4 mt-6 flex items-center gap-2 border-t bg-background px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10"
        >
          <Button type="submit" size="lg" disabled={pending} data-testid="link-submit">
            {pending ? <Loader2 className="size-4 animate-spin" /> : null}
            {mode === "create" ? "Create link" : "Save changes"}
          </Button>
          <Button type="button" size="lg" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          {unsaved && mode === "edit" ? (
            <span className="text-sm text-muted-foreground max-sm:sr-only">Not saved yet</span>
          ) : null}
        </div>
      </form>
    </Form>
  );
}
