"use client";

import { Loader2, Plus, X } from "lucide-react";
import { useId, useState } from "react";
import { ImageUpload, type UploadedImage } from "@/components/image-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  parseBlock,
  type BioBlockKind,
  type BioBlockValue,
  type BioContact,
  type BioLayout,
} from "@/lib/bio-blocks";
import { LIMITS } from "@/lib/constants";
import { toIso, toLocalInput } from "@/lib/datetime-local";
import { PREVIEW_WARNING_LABELS, PREVIEW_WARNINGS, type PreviewWarning } from "@/lib/preview-page";
import { destinationUrlSchema } from "@/features/links/schemas";
import type { BioBlockDto } from "@/server/services/bio.service";

/** What the form holds while someone types, for every kind at once; only the fields of its kind are used. */
interface Draft {
  label: string;
  url: string;
  text: string;
  button: string;
  embedUrl: string;
  items: { question: string; answer: string }[];
  contact: BioContact;
  layout: BioLayout;
  highlight: boolean;
  thumbnail: UploadedImage | null;
  startsAt: string;
  endsAt: string;
  password: string;
  removePassword: boolean;
  warning: PreviewWarning;
}

/** What the server action needs, apart from the block's id. */
export interface BlockFormOutput {
  block: BioBlockValue;
  url?: string;
  layout?: BioLayout;
  highlight?: boolean;
  thumbnailId?: string | null;
  startsAt: string | null;
  endsAt: string | null;
  password?: string | null;
  warning?: PreviewWarning;
}

const EMPTY_CONTACT: BioContact = {
  name: "",
  organization: "",
  jobTitle: "",
  phone: "",
  email: "",
  website: "",
};

const STARTING_LABELS: Partial<Record<BioBlockKind, string>> = {
  contact: "Save contact",
  signup: "Stay in touch",
};

function draftFrom(kind: BioBlockKind, block: BioBlockDto | null): Draft {
  const content = block?.content ?? null;
  return {
    label: block?.label ?? STARTING_LABELS[kind] ?? "",
    url: block?.link?.destinationUrl ?? "",
    text: content && "text" in content ? content.text : "",
    button: content && "button" in content && typeof content.button === "string" ? content.button : "Sign up",
    embedUrl: content && "url" in content ? content.url : "",
    items: content && "items" in content ? content.items : [{ question: "", answer: "" }],
    contact: content && "name" in content ? content : EMPTY_CONTACT,
    layout: block?.layout ?? "classic",
    highlight: block?.highlight ?? false,
    thumbnail: block?.thumbnail ?? null,
    startsAt: toLocalInput(block?.startsAt ?? null),
    endsAt: toLocalInput(block?.endsAt ?? null),
    password: "",
    removePassword: false,
    warning: block?.link?.warning ?? "none",
  };
}

function contentFrom(kind: BioBlockKind, draft: Draft): unknown {
  switch (kind) {
    case "text":
      return { text: draft.text };
    case "signup":
      return { text: draft.text, button: draft.button };
    case "embed":
      return { url: draft.embedUrl };
    case "faq":
      return { items: draft.items };
    case "contact":
      return draft.contact;
    default:
      return null;
  }
}

function outputFrom(kind: BioBlockKind, draft: Draft): BlockFormOutput | { error: string } {
  const parsed = parseBlock({ kind, label: draft.label, content: contentFrom(kind, draft) });
  if (!parsed.ok) return { error: parsed.error };
  const schedule = { startsAt: toIso(draft.startsAt) ?? null, endsAt: toIso(draft.endsAt) ?? null };
  if (schedule.startsAt && schedule.endsAt && schedule.endsAt <= schedule.startsAt) {
    return { error: "The end has to be after the start" };
  }
  if (kind !== "link") return { block: parsed.value, ...schedule };

  const url = destinationUrlSchema.safeParse(draft.url);
  if (!url.success) return { error: url.error.issues[0]?.message ?? "Enter a valid link" };
  if (draft.password && draft.password.length < LIMITS.passwordMin) {
    return { error: `Passwords need at least ${LIMITS.passwordMin} characters` };
  }
  return {
    block: parsed.value,
    url: url.data,
    layout: draft.thumbnail ? draft.layout : "classic",
    highlight: draft.highlight,
    thumbnailId: draft.thumbnail?.id ?? null,
    warning: draft.warning,
    ...(draft.password ? { password: draft.password } : draft.removePassword ? { password: null } : {}),
    ...schedule,
  };
}

const LABEL_NAMES: Record<BioBlockKind, string> = {
  link: "Label",
  heading: "Heading",
  text: "Title (optional)",
  embed: "Title (optional)",
  signup: "Title",
  faq: "Title (optional)",
  contact: "Text on the button",
};

/** Writes one block, new or existing. Nothing is saved until the person says so. */
export function BlockForm({
  kind,
  block,
  pending,
  serverError,
  onSave,
  onCancel,
}: {
  kind: BioBlockKind;
  block: BioBlockDto | null;
  pending: boolean;
  serverError: string | null;
  onSave: (output: BlockFormOutput) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(() => draftFrom(kind, block));
  const [problem, setProblem] = useState<string | null>(null);
  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));
  const error = problem ?? serverError;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const output = outputFrom(kind, draft);
    if ("error" in output) {
      setProblem(output.error);
      return;
    }
    setProblem(null);
    onSave(output);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4" data-testid="block-form">
      <div className={kind === "link" ? "grid gap-4 sm:grid-cols-2" : "space-y-4"}>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-label`}>{LABEL_NAMES[kind]}</Label>
          <Input
            id={`${id}-label`}
            value={draft.label}
            onChange={(e) => set({ label: e.target.value })}
            autoComplete="off"
            autoFocus
          />
        </div>
        {kind === "link" ? (
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-url`}>Link</Label>
            <Input
              id={`${id}-url`}
              type="url"
              placeholder="https://…"
              value={draft.url}
              onChange={(e) => set({ url: e.target.value })}
              autoComplete="off"
            />
          </div>
        ) : null}
      </div>

      {kind === "text" ? (
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-text`}>Text</Label>
          <Textarea
            id={`${id}-text`}
            rows={4}
            value={draft.text}
            onChange={(e) => set({ text: e.target.value })}
          />
          <p className="text-xs text-muted-foreground">
            {[...draft.text].length}/{LIMITS.bioBlockTextMax}
          </p>
        </div>
      ) : null}

      {kind === "signup" ? (
        <>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-about`}>What people get (optional)</Label>
            <Textarea
              id={`${id}-about`}
              rows={2}
              placeholder="One email a month with new pieces."
              value={draft.text}
              onChange={(e) => set({ text: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-button`}>Text on the button</Label>
            <Input
              id={`${id}-button`}
              value={draft.button}
              onChange={(e) => set({ button: e.target.value })}
              autoComplete="off"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            People tick a box to agree that you keep their address and may email them. You find the addresses
            in the Audience tab. Vialb sends them nothing.
          </p>
        </>
      ) : null}

      {kind === "embed" ? (
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-embed`}>Link to the video or song</Label>
          <Input
            id={`${id}-embed`}
            type="url"
            placeholder="https://www.youtube.com/watch?v=…"
            value={draft.embedUrl}
            onChange={(e) => set({ embedUrl: e.target.value })}
            autoComplete="off"
          />
          <p className="text-xs text-muted-foreground">
            YouTube, Vimeo, Spotify, SoundCloud or Apple Music. The player only loads when a visitor asks for
            it.
          </p>
        </div>
      ) : null}

      {kind === "faq" ? <FaqFields items={draft.items} onChange={(items) => set({ items })} /> : null}

      {kind === "contact" ? (
        <ContactFields contact={draft.contact} onChange={(contact) => set({ contact })} />
      ) : null}

      <details className="rounded-md border px-3 py-2">
        <summary className="cursor-pointer text-sm font-medium">More options</summary>
        <div className="space-y-5 pt-4 pb-2">
          {kind === "link" ? (
            <>
              <ImageUpload
                purpose="thumbnail"
                label="Picture"
                value={draft.thumbnail}
                onChange={(thumbnail) => set({ thumbnail })}
              />
              {draft.thumbnail ? (
                <div className="space-y-1.5">
                  <Label htmlFor={`${id}-layout`}>Picture size</Label>
                  <Select
                    value={draft.layout}
                    onValueChange={(layout) => set({ layout: layout as BioLayout })}
                  >
                    <SelectTrigger id={`${id}-layout`} className="w-full sm:w-64">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="classic">Small, beside the label</SelectItem>
                      <SelectItem value="featured">Large, above the label</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor={`${id}-highlight`} className="font-normal">
                  Make it stand out with the accent colour
                </Label>
                <Switch
                  id={`${id}-highlight`}
                  checked={draft.highlight}
                  onCheckedChange={(highlight) => set({ highlight })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`${id}-warning`}>Warning before it opens</Label>
                <Select
                  value={draft.warning}
                  onValueChange={(warning) => set({ warning: warning as PreviewWarning })}
                >
                  <SelectTrigger id={`${id}-warning`} className="w-full sm:w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PREVIEW_WARNINGS.map((warning) => (
                      <SelectItem key={warning} value={warning}>
                        {PREVIEW_WARNING_LABELS[warning]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`${id}-password`}>Password (optional)</Label>
                <Input
                  id={`${id}-password`}
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={draft.password}
                  placeholder={block?.link?.hasPassword ? "Has one. Type to replace it" : ""}
                  onChange={(e) => set({ password: e.target.value, removePassword: false })}
                />
                {block?.link?.hasPassword && !draft.password ? (
                  <div className="flex items-center gap-2 pt-1">
                    <Switch
                      id={`${id}-remove-password`}
                      checked={draft.removePassword}
                      onCheckedChange={(removePassword) => set({ removePassword })}
                    />
                    <Label htmlFor={`${id}-remove-password`} className="font-normal">
                      Remove the password
                    </Label>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-from`}>Show from</Label>
              <Input
                id={`${id}-from`}
                type="datetime-local"
                value={draft.startsAt}
                onChange={(e) => set({ startsAt: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-until`}>Hide after</Label>
              <Input
                id={`${id}-until`}
                type="datetime-local"
                value={draft.endsAt}
                onChange={(e) => set({ endsAt: e.target.value })}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            In your own time zone. Leave both empty to show it all the time.
          </p>
        </div>
      </details>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {block ? "Save" : "Add to page"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function FaqFields({
  items,
  onChange,
}: {
  items: Draft["items"];
  onChange: (items: Draft["items"]) => void;
}) {
  const id = useId();
  const patch = (index: number, change: Partial<Draft["items"][number]>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...change } : item)));
  return (
    <div className="space-y-4">
      {items.map((item, index) => (
        <fieldset key={index} className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor={`${id}-q${index}`}>Question {index + 1}</Label>
            {items.length > 1 ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove question ${index + 1}`}
                onClick={() => onChange(items.filter((_, i) => i !== index))}
              >
                <X className="size-4" aria-hidden />
              </Button>
            ) : null}
          </div>
          <Input
            id={`${id}-q${index}`}
            value={item.question}
            onChange={(e) => patch(index, { question: e.target.value })}
          />
          <Textarea
            aria-label={`Answer ${index + 1}`}
            placeholder="Answer"
            rows={2}
            value={item.answer}
            onChange={(e) => patch(index, { answer: e.target.value })}
          />
        </fieldset>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={items.length >= LIMITS.bioQuestionsMax}
        onClick={() => onChange([...items, { question: "", answer: "" }])}
      >
        <Plus className="size-4" aria-hidden /> Add a question
      </Button>
    </div>
  );
}

const CONTACT_FIELDS: { name: keyof BioContact; label: string; type: string }[] = [
  { name: "name", label: "Full name", type: "text" },
  { name: "jobTitle", label: "Job title (optional)", type: "text" },
  { name: "organization", label: "Organization (optional)", type: "text" },
  { name: "phone", label: "Phone (optional)", type: "tel" },
  { name: "email", label: "Email (optional)", type: "email" },
  { name: "website", label: "Website (optional)", type: "url" },
];

function ContactFields({
  contact,
  onChange,
}: {
  contact: BioContact;
  onChange: (contact: BioContact) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2">
        {CONTACT_FIELDS.map((field) => (
          <div key={field.name} className="space-y-1.5">
            <Label htmlFor={`${id}-${field.name}`}>{field.label}</Label>
            <Input
              id={`${id}-${field.name}`}
              type={field.type}
              autoComplete="off"
              value={contact[field.name]}
              onChange={(e) => onChange({ ...contact, [field.name]: e.target.value })}
            />
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Everyone who opens your page can read this. Only add what you want to be public.
      </p>
    </div>
  );
}
