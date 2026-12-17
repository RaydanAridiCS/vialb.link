"use client";

import { Download, ImagePlus, X } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { ChoiceGroup } from "@/components/choice-group";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Slash } from "@/features/showcase/stage";
import { HEX_COLOR_PATTERN } from "@/lib/constants";
import { EMPTY_QR_FIELDS, qrContent, type QrContentKind } from "@/lib/qr-content";
import { isScannable, normalizeFrameText } from "@/lib/qr-options";
import { composeQrSvg } from "@/lib/qr-svg";
import { hostOf, keepPendingUrl, readTypedUrl } from "@/lib/typed-url";
import { useEarlyInput } from "@/lib/use-early-input";
import { QrControls, type QrControlValues } from "./qr-controls";
import { downloadDataUrl, QrPreview } from "./qr-preview";

const KINDS: { value: QrContentKind; label: string }[] = [
  { value: "link", label: "Link" },
  { value: "wifi", label: "Wi-Fi" },
  { value: "text", label: "Text" },
];

/** A logo is drawn this large at most, so that a downloaded SVG stays small. */
const LOGO_PX = 384;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This picture cannot be read"));
    image.src = src;
  });
}

function draw(image: HTMLImageElement, width: number, height: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw pictures");
  context.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL("image/png");
}

/** Reads and shrinks a picture inside the browser. */
async function readLogo(file: File): Promise<string> {
  const address = URL.createObjectURL(file);
  try {
    const image = await loadImage(address);
    // An SVG file does not have to have a size of its own.
    const [width, height] = [image.naturalWidth || LOGO_PX, image.naturalHeight || LOGO_PX];
    const scale = Math.min(1, LOGO_PX / Math.max(width, height));
    return draw(image, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  } finally {
    URL.revokeObjectURL(address);
  }
}

async function toPng(svg: string): Promise<string> {
  const image = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  return draw(image, image.naturalWidth, image.naturalHeight);
}

const START: QrControlValues = {
  fg: "#0E3B2E",
  bg: "#FFFFFF",
  ecc: "M",
  frame: "none",
  frameText: "",
  shape: "rounded",
  logo: null,
};

/**
 * Makes a QR code without an account. Everything happens in the browser: what is typed, a Wi-Fi password and the logo
 * included, is never sent anywhere.
 */
export function QrGenerator({ siteUrl, signedIn }: { siteUrl: string; signedIn: boolean }) {
  const id = useId();
  const [kind, setKind] = useState<QrContentKind>("link");
  const [fields, setFields] = useState(EMPTY_QR_FIELDS);
  const [design, setDesign] = useState(START);
  const content = qrContent(kind, fields);
  const value = content?.value ?? null;
  const coloursWork =
    HEX_COLOR_PATTERN.test(design.fg) &&
    HEX_COLOR_PATTERN.test(design.bg) &&
    isScannable(design.fg, design.bg);
  const ready = value !== null && coloursWork;

  const set = (patch: Partial<typeof fields>) => setFields((current) => ({ ...current, ...patch }));
  const linkField = useEarlyInput((link) => set({ link }));

  const compose = (pixelWidth?: number) =>
    composeQrSvg(
      value ?? "",
      { ...design, frameText: normalizeFrameText(design.frameText), logo: design.logo?.url ?? null },
      { pixelWidth },
    );

  async function download(format: "svg" | "png", pixels = 1024) {
    try {
      if (format === "svg") {
        downloadDataUrl(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(compose())}`, "qr-code.svg");
      } else {
        downloadDataUrl(await toPng(compose(pixels)), `qr-code-${pixels}.png`);
      }
    } catch {
      toast.error("The file could not be made in this browser");
    }
  }

  const address = kind === "link" ? readTypedUrl(fields.link) : null;
  const isShort = address !== null && hostOf(address) === hostOf(siteUrl);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_24rem] lg:grid-rows-[auto_1fr] lg:gap-6">
      <div className="space-y-5 rounded-2xl border bg-card p-5 shadow-paper sm:p-7">
        <ChoiceGroup legend="What should the code open?" options={KINDS} value={kind} onChange={setKind} />
        {kind === "link" ? (
          <div className="space-y-2">
            <Label htmlFor={`${id}-link`}>Web address</Label>
            <Input
              id={`${id}-link`}
              type="url"
              inputMode="url"
              className="h-12 text-base"
              placeholder="example.com/menu"
              autoComplete="off"
              ref={linkField}
              value={fields.link}
              onChange={(event) => set({ link: event.target.value })}
              aria-describedby={`${id}-problem`}
            />
          </div>
        ) : null}
        {kind === "wifi" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor={`${id}-ssid`}>Network name</Label>
                <Input
                  id={`${id}-ssid`}
                  autoComplete="off"
                  maxLength={32}
                  value={fields.wifiName}
                  onChange={(event) => set({ wifiName: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${id}-wifi-password`}>Network password</Label>
                <Input
                  id={`${id}-wifi-password`}
                  autoComplete="off"
                  maxLength={63}
                  placeholder="Empty for an open network"
                  value={fields.wifiPassword}
                  onChange={(event) => set({ wifiPassword: event.target.value })}
                  aria-describedby={`${id}-problem`}
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                id={`${id}-hidden`}
                checked={fields.wifiHidden}
                onCheckedChange={(wifiHidden) => set({ wifiHidden })}
              />
              <Label htmlFor={`${id}-hidden`} className="font-normal">
                The network name is hidden
              </Label>
            </div>
            <p className="text-sm text-muted-foreground">
              The password stays in this browser. Anyone who scans the code can read it, so use your guest
              network.
            </p>
          </>
        ) : null}
        {kind === "text" ? (
          <div className="space-y-2">
            <Label htmlFor={`${id}-text`}>Text</Label>
            <Textarea
              id={`${id}-text`}
              rows={4}
              maxLength={500}
              value={fields.text}
              onChange={(event) => set({ text: event.target.value })}
              aria-describedby={`${id}-problem`}
            />
          </div>
        ) : null}
        <p id={`${id}-problem`} role="alert" className="text-sm text-destructive empty:hidden">
          {content?.problem}
        </p>
      </div>

      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="overflow-hidden rounded-2xl border bg-card shadow-paper lg:sticky lg:top-20">
          <div className="relative isolate grid place-items-center overflow-hidden bg-stage px-6 py-10">
            <Slash className="left-1/2 w-[34%]" />
            <QrPreview
              value={value ?? `${siteUrl}/qr-code-generator`}
              fg={design.fg}
              bg={design.bg}
              ecc={design.ecc}
              frame={design.frame}
              frameText={design.frameText}
              shape={design.shape}
              logoUrl={design.logo?.url}
              size={236}
              className="rounded-xl border-0 shadow-object"
            />
          </div>
          <div className="space-y-4 p-5">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {value === null
                ? "An example. Fill in the field and this becomes your code."
                : coloursWork
                  ? "Your code is ready. Scan it once before you print."
                  : "Phones could not read these colours. Pick a darker foreground or a lighter background."}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                className="col-span-2"
                disabled={!ready}
                onClick={() => download("png", 2048)}
              >
                <Download className="size-4" aria-hidden /> Large PNG for print
              </Button>
              <Button type="button" variant="outline" disabled={!ready} onClick={() => download("png")}>
                PNG
              </Button>
              <Button type="button" variant="outline" disabled={!ready} onClick={() => download("svg")}>
                SVG
              </Button>
            </div>
            {address && !isShort ? (
              <p className="border-t pt-4 text-sm text-muted-foreground">
                The address is inside the code, so it cannot be changed once it is printed.{" "}
                <Link
                  href={signedIn ? "/dashboard" : "/sign-up"}
                  onClick={() => keepPendingUrl(address)}
                  className="font-medium text-foreground underline underline-offset-4 hover:decoration-2"
                >
                  Make it a short link first
                </Link>{" "}
                and you can change it later and count the scans.
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border bg-card p-5 shadow-paper sm:p-7">
        <h2 className="mb-5 font-display text-2xl">Make it yours</h2>
        <QrControls
          idPrefix={id}
          value={design}
          onChange={(patch) => setDesign((current) => ({ ...current, ...patch }))}
          logoField={
            <LogoField
              value={design.logo?.url ?? null}
              onChange={(url) =>
                setDesign((current) => ({ ...current, logo: url ? { id: "local", url } : null }))
              }
            />
          }
        />
      </div>
    </div>
  );
}

/** Like `ImageUpload`, but the picture never leaves the browser. */
function LogoField({ value, onChange }: { value: string | null; onChange: (url: string | null) => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function pick(file: File) {
    setProblem(null);
    try {
      onChange(await readLogo(file));
    } catch {
      setProblem("This picture cannot be read. Try a PNG, JPG or SVG.");
    }
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Logo in the middle</Label>
      <input
        ref={input}
        id={id}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void pick(file);
        }}
      />
      <div className="flex items-center gap-3">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element -- a data address from this browser
          <img src={value} alt="" className="size-12 rounded-lg border bg-white object-contain" />
        ) : null}
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
          <ImagePlus className="size-4" aria-hidden /> {value ? "Replace" : "Choose a picture"}
        </Button>
        {value ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
            <X className="size-4" aria-hidden /> Remove
          </Button>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">
        A simple, square logo on a plain background works best. It is not uploaded.
      </p>
      <p role="alert" className="text-sm text-destructive empty:hidden">
        {problem}
      </p>
    </div>
  );
}
