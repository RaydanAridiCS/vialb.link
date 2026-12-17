"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, Eye, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useMemo, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from "react";
import { useForm, useWatch, type FieldErrors, type Resolver } from "react-hook-form";
import { toast } from "sonner";
import { ConfirmDialog, type Confirmation } from "@/components/confirm-dialog";
import { CopyButton } from "@/components/copy-button";
import { AnalyticsSkeleton, ListSkeleton } from "@/components/skeletons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UnsavedGuard } from "@/components/unsaved-guard";
import { actionMessage } from "@/lib/action-error";
import { normalizeHandle, normalizeSocialUrl, type SocialLink } from "@/lib/bio";
import { blockName } from "@/lib/bio-blocks";
import { bioStyleSchema } from "@/lib/bio-style";
import { LIMITS } from "@/lib/constants";
import type { ImportedPage } from "@/lib/page-import";
import type {
  BioBlockDto,
  BioEditorDto,
  BioPageDto,
  BioProfileDto,
  HandleCheck,
} from "@/server/services/bio.service";
import { deleteBioPageAction, saveBioProfileAction, setBioPublishedAction } from "../actions";
import { previewBlocks } from "../preview-page";
import { saveBioProfileSchema } from "../schemas";
import { AddToProfiles } from "./add-to-profiles";
import { BioPageView } from "./bio-page-view";
import { BlocksCard } from "./blocks-card";
import { CreatePage } from "./create-page";
import { DesignFields } from "./design-fields";
import {
  BIO_TAB_LABELS,
  BIO_TABS,
  SERVER_TABS,
  socialValue,
  tabOf,
  valuesFrom,
  type BioFormValues,
  type BioTab,
} from "./form-values";
import { PageQrDialog } from "./page-qr-dialog";
import { ImportDialog } from "./import-dialog";
import { ProfileCard, SocialsCard } from "./profile-fields";
import { DeletePageCard, SettingsFields } from "./settings-fields";

export function BioEditor({
  initial,
  siteUrl,
  suggestion,
  suggestionCheck,
  initialTab = "content",
  panel,
}: {
  initial: BioEditorDto;
  siteUrl: string;
  suggestion: { handle: string; displayName: string };
  /** Whether the suggested handle is free, when someone asked for it by name. */
  suggestionCheck?: HandleCheck;
  initialTab?: BioTab;
  /** What the tab in the address shows, for the tabs that are rendered on the server. */
  panel?: { tab: BioTab; content: ReactNode };
}) {
  const [profile, setProfile] = useState(initial.profile);
  const [blocks, setBlocks] = useState(initial.blocks);

  if (!profile)
    return (
      <CreatePage
        siteUrl={siteUrl}
        suggestion={suggestion}
        suggestionCheck={suggestionCheck}
        onCreated={setProfile}
      />
    );
  return (
    <PageEditor
      profile={profile}
      blocks={blocks}
      siteUrl={siteUrl}
      initialTab={initialTab}
      onProfile={setProfile}
      onBlocks={setBlocks}
      panel={panel}
    />
  );
}

/** The first field with a problem, as a path like `socials.0.value`. */
function firstError(errors: FieldErrors, prefix = ""): string | null {
  for (const [key, error] of Object.entries(errors)) {
    if (!error) continue;
    const path = `${prefix}${key}`;
    if (typeof error.message === "string") return path;
    const inner = firstError(error as FieldErrors, `${path}.`);
    if (inner) return inner;
  }
  return null;
}

function PageEditor({
  profile,
  blocks,
  siteUrl,
  initialTab,
  onProfile,
  onBlocks,
  panel,
}: {
  profile: BioProfileDto;
  blocks: BioBlockDto[];
  siteUrl: string;
  initialTab: BioTab;
  onProfile: (profile: BioProfileDto | null) => void;
  onBlocks: Dispatch<SetStateAction<BioBlockDto[]>>;
  panel: { tab: BioTab; content: ReactNode } | undefined;
}) {
  const router = useRouter();
  const [tab, setTab] = useState(initialTab);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [adding, setAdding] = useState(false);
  const form = useForm<BioFormValues>({
    resolver: zodResolver(saveBioProfileSchema) as unknown as Resolver<BioFormValues>,
    defaultValues: valuesFrom(profile),
  });
  const values = useWatch({ control: form.control }) as BioFormValues;
  const dirty = form.formState.isDirty;

  function showTab(next: BioTab) {
    setTab(next);
    if (SERVER_TABS.includes(next)) return router.replace(`?tab=${next}`, { scroll: false });
    // So a reload or a shared address opens the same tab. Nothing has to be fetched for it.
    window.history.replaceState(null, "", next === "content" ? location.pathname : `?tab=${next}`);
  }

  const save = useAction(saveBioProfileAction, {
    onSuccess: ({ data }) => {
      if (!data) return;
      onProfile(data.profile);
      form.reset(valuesFrom(data.profile));
      toast.success(data.profile.isPublished ? "Page saved and live" : "Page saved");
      router.refresh();
    },
    onError: ({ error }) => {
      toast.error(actionMessage(error, "Please check the form for errors"));
      const { field, message } = error.serverError ?? {};
      const name = field?.split(".")[0];
      if (name && message && name in form.getValues()) {
        showTab(tabOf(name));
        form.setError(name as keyof BioFormValues, { message }, { shouldFocus: true });
      }
    },
  });
  const publish = useAction(setBioPublishedAction, {
    onSuccess: ({ data }) => {
      if (!data) return;
      onProfile(data.profile);
      toast.success(data.profile.isPublished ? "Your page is live" : "Your page is offline");
      // The moment people ask themselves where to put it.
      setAdding(data.profile.isPublished);
      router.refresh();
    },
    onError: ({ error }) => toast.error(actionMessage(error, "Could not change this")),
  });
  const removePage = useAction(deleteBioPageAction, {
    onSuccess: () => {
      toast.success("Bio page deleted");
      onBlocks([]);
      onProfile(null);
      router.refresh();
    },
    onError: ({ error }) => toast.error(actionMessage(error, "Could not delete the page")),
  });

  const submit = (event?: FormEvent) =>
    void form.handleSubmit(
      (next) =>
        save.execute({
          ...next,
          socials: next.socials.filter((row) => row.value.trim().length > 0),
          // A link that was removed since cannot be where everyone goes.
          redirectBlockId: blocks.some((b) => b.id === next.redirectBlockId) ? next.redirectBlockId : null,
        }),
      (errors) => {
        const field = firstError(errors);
        if (field) showTab(tabOf(field));
      },
    )(event);

  /** What came along from another page goes only where there is nothing yet, and is not saved by itself. */
  function fillIn(page: ImportedPage) {
    const now = form.getValues();
    const change = { shouldDirty: true, shouldValidate: true };
    if (page.displayName && !now.displayName.trim()) form.setValue("displayName", page.displayName, change);
    if (page.bio && !now.bio.trim()) form.setValue("bio", page.bio, change);
    const rows = now.socials.filter((row) => row.value.trim());
    const fresh = page.socials.filter(({ platform }) => !rows.some((row) => row.platform === platform));
    if (fresh.length > 0) {
      form.setValue(
        "socials",
        [...rows, ...fresh.map((s) => ({ platform: s.platform, value: socialValue(s) }))].slice(
          0,
          LIMITS.bioSocialsMax,
        ),
        change,
      );
    }
  }

  // The preview follows the form as you type; the blocks come from the saved state.
  const preview = useMemo<BioPageDto>(() => {
    const socials: SocialLink[] = [];
    for (const row of values.socials) {
      if (!row.value) continue;
      const result = normalizeSocialUrl(row.platform, row.value);
      if (result.ok) socials.push({ platform: row.platform, url: result.url });
    }
    const avatar = values.avatarUrl.trim();
    const handle = normalizeHandle(values.handle) || profile.handle;
    const displayName = values.displayName.trim() || null;
    // Half-typed or unreadable colours keep the last saved ones until they are fine.
    const colors = bioStyleSchema.shape.colors.safeParse(values.style.colors);
    return {
      handle,
      displayName,
      bio: values.bio.trim() || null,
      avatarUrl: values.avatar?.url ?? (avatar.startsWith("https://") ? avatar : null),
      backgroundUrl: values.background?.url ?? null,
      theme: values.theme,
      style: { ...values.style, colors: colors.success ? colors.data : profile.style.colors },
      socials,
      showBadge: values.showBadge,
      blocks: previewBlocks(blocks, { handle, displayName }),
    };
  }, [values, blocks, profile]);

  const target = blocks.find((block) => block.id === profile.redirectBlockId && block.state === "live");

  const section = (children: ReactNode) => (
    <form onSubmit={submit} noValidate className="space-y-6">
      {children}
    </form>
  );

  return (
    <div className="space-y-6">
      <UnsavedGuard dirty={dirty} />
      <div className="flex flex-wrap items-center gap-2 border-b pb-5">
        <Badge variant={profile.isPublished ? "default" : "secondary"} className="mr-1">
          {profile.isPublished ? "Published" : "Draft"}
        </Badge>
        <span className="mr-1 min-w-0 truncate text-lg font-semibold">
          {profile.pageUrl.replace(/^https?:\/\//, "")}
        </span>
        <CopyButton value={profile.pageUrl} label="Copy link" />
        {profile.isPublished ? (
          <Button variant="outline" size="sm" asChild>
            {/* A plain link: the page has its own security policy, which only a full load applies. */}
            <a href={`/@${profile.handle}`} target="_blank" rel="noopener">
              <ExternalLink className="size-4" aria-hidden /> Open
            </a>
          </Button>
        ) : null}
        <PageQrDialog handle={profile.handle} />
        {profile.isPublished ? (
          <AddToProfiles
            handle={profile.handle}
            pageUrl={profile.pageUrl}
            open={adding}
            onOpenChange={setAdding}
          />
        ) : null}
        <Sheet>
          <SheetTrigger asChild>
            <Button type="button" variant="outline" size="sm" className="lg:hidden">
              <Eye className="size-4" aria-hidden /> Preview
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="h-[92svh] gap-0 p-0" aria-describedby={undefined}>
            <SheetTitle className="border-b p-4 text-base">Preview</SheetTitle>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <BioPageView page={preview} preview />
            </div>
          </SheetContent>
        </Sheet>
        <div className="ml-auto">
          {profile.isPublished ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={publish.isPending}
              onClick={() =>
                setConfirmation({
                  title: "Take your page offline?",
                  description:
                    "Visitors will see a “not found” page until you publish it again. Nothing is deleted.",
                  action: "Take offline",
                  destructive: true,
                  onConfirm: () => publish.execute({ isPublished: false }),
                })
              }
            >
              Unpublish
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={publish.isPending || dirty}
              onClick={() => publish.execute({ isPublished: true })}
            >
              {publish.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              Publish page
            </Button>
          )}
        </div>
        {target && profile.isPublished ? (
          <p className="w-full text-sm text-warning">
            Visitors go straight to “{blockName(target)}” instead of seeing this page.{" "}
            <button
              type="button"
              className="cursor-pointer underline underline-offset-4"
              onClick={() => showTab("settings")}
            >
              Change
            </button>
          </p>
        ) : null}
        {!profile.isPublished && dirty ? (
          <p className="w-full text-right text-xs text-muted-foreground">Save your changes, then publish.</p>
        ) : null}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Form {...form}>
          <Tabs value={tab} onValueChange={(next) => showTab(next as BioTab)} className="min-w-0 gap-6">
            <TabsList variant="line" className="max-w-full justify-start overflow-x-auto overflow-y-hidden">
              {BIO_TABS.map((key) => (
                <TabsTrigger key={key} value={key} className="flex-none px-3">
                  {BIO_TAB_LABELS[key]}
                </TabsTrigger>
              ))}
            </TabsList>
            {/* All of them stay in the page, so half-written content survives a look at another tab. */}
            <TabsContent value="content" forceMount className="space-y-6 data-[state=inactive]:hidden">
              <BlocksCard blocks={blocks} onChange={onBlocks}>
                <ImportDialog
                  blocks={blocks}
                  onAdded={(added) => onBlocks((current) => [...current, ...added])}
                  onFill={fillIn}
                />
              </BlocksCard>
              {section(
                <>
                  <ProfileCard form={form} />
                  <SocialsCard form={form} />
                </>,
              )}
            </TabsContent>
            <TabsContent value="design" forceMount className="data-[state=inactive]:hidden">
              {section(<DesignFields form={form} />)}
            </TabsContent>
            {SERVER_TABS.map((key) => (
              <TabsContent key={key} value={key}>
                {panel?.tab === key ? (
                  panel.content
                ) : key === "insights" ? (
                  <AnalyticsSkeleton />
                ) : (
                  <ListSkeleton />
                )}
              </TabsContent>
            ))}
            <TabsContent value="settings" forceMount className="space-y-6 data-[state=inactive]:hidden">
              {section(
                <SettingsFields form={form} siteUrl={siteUrl} handle={profile.handle} blocks={blocks} />,
              )}
              <DeletePageCard
                onDelete={() =>
                  setConfirmation({
                    title: "Delete your bio page?",
                    description:
                      "The page and everything on it stop working right away, and the short links behind its buttons are removed. Its statistics and the email addresses people left on it are deleted: export the addresses first if you need them. Your handle becomes available to others.",
                    action: "Delete",
                    destructive: true,
                    onConfirm: () => removePage.execute({}),
                  })
                }
              />
            </TabsContent>
          </Tabs>
        </Form>

        <aside
          className="relative isolate overflow-hidden rounded-xl bg-stage px-6 py-7 max-lg:hidden lg:sticky lg:top-8 lg:self-start"
          aria-label="Preview"
        >
          <span
            aria-hidden
            className="absolute inset-y-0 left-1/2 -z-10 w-28 -translate-x-1/2 -skew-x-[21.8deg] bg-stage-band"
          />
          <div className="overflow-hidden rounded-[2.4rem] border-8 border-[#111312] shadow-object">
            <div
              className="h-[34rem] max-h-[calc(100svh-9rem)] [scrollbar-width:none] overflow-y-auto overscroll-contain"
              data-testid="bio-preview"
            >
              {/* Laid out at the width of a small phone, then drawn smaller. */}
              <div className="grid min-h-full [zoom:0.8]">
                <BioPageView page={preview} preview />
              </div>
            </div>
          </div>
        </aside>
      </div>

      {dirty ? (
        <div
          data-save-bar
          className="sticky bottom-0 z-30 -mx-4 flex items-center gap-2 border-t bg-background px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10"
        >
          <Button type="button" disabled={save.isPending} onClick={() => submit()} data-testid="bio-save">
            {save.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            Save changes
          </Button>
          <Button type="button" variant="outline" onClick={() => form.reset(valuesFrom(profile))}>
            Discard
          </Button>
          <span className="text-sm text-muted-foreground max-sm:sr-only">Not saved yet</span>
        </div>
      ) : null}
      <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </div>
  );
}
