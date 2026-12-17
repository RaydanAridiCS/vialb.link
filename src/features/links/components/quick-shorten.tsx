"use client";

import { ArrowRight, BarChart3, Loader2, QrCode } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import QRCode from "qrcode";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { CopyButton } from "@/components/copy-button";
import { Turnstile } from "@/components/turnstile";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { actionMessage } from "@/lib/action-error";
import { CLAIM_TOKENS_STORAGE_KEY } from "@/lib/constants";
import { withReturnPath } from "@/lib/return-path";
import { completeUrl, keepPendingUrl, pendingUrl } from "@/lib/typed-url";
import { useEarlyInput } from "@/lib/use-early-input";
import { cn } from "@/lib/utils";
import { quickCreateLinkAction } from "../actions";
import { destinationUrlSchema } from "../schemas";
import { downloadDataUrl, QrPreview } from "./qr-preview";

export function storeClaimToken(token: string) {
  try {
    const existing = JSON.parse(localStorage.getItem(CLAIM_TOKENS_STORAGE_KEY) ?? "[]") as unknown;
    const tokens = Array.isArray(existing) ? existing.filter((t): t is string => typeof t === "string") : [];
    localStorage.setItem(CLAIM_TOKENS_STORAGE_KEY, JSON.stringify([...tokens, token].slice(-100)));
  } catch {
    // storage unavailable (private mode): the link still works, it just can't be claimed later
  }
}

export interface QuickShortenProps {
  signedIn: boolean;
  anonymousAllowed: boolean;
  turnstileSiteKey: string | null;
  nonce?: string;
  /** For the top of a public page. */
  large?: boolean;
  onUrlChange?: (url: string) => void;
  onCreated?: (shortUrl: string, destinationUrl: string) => void;
}

const noUpdates = () => () => {};

export function QuickShorten({
  signedIn,
  anonymousAllowed,
  turnstileSiteKey,
  nonce,
  large = false,
  onUrlChange,
  onCreated,
}: QuickShortenProps) {
  const router = useRouter();
  // What was typed before signing up, until something else is typed here.
  const pending = useSyncExternalStore(noUpdates, pendingUrl, () => null);
  const [typed, setUrl] = useState<string | null>(null);
  const url = typed ?? (signedIn ? pending : null) ?? "";
  const [error, setError] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | undefined>();
  const [captchaReset, setCaptchaReset] = useState(0);
  const [showQr, setShowQr] = useState(false);
  const canCreate = signedIn || anonymousAllowed;
  const needsCaptcha = !signedIn && !!turnstileSiteKey;

  const { execute, result, isPending, reset } = useAction(quickCreateLinkAction, {
    onSuccess: ({ data }) => {
      if (data?.claimToken) storeClaimToken(data.claimToken);
      if (data) onCreated?.(data.link.shortUrl, data.link.destinationUrl);
      keepPendingUrl(null);
      setUrl("");
      setShowQr(false);
    },
    onError: ({ error: e }) => {
      setError(actionMessage(e, "Please enter a valid http(s) URL"));
      toast.error(actionMessage(e, "Could not shorten this URL"));
    },
    onSettled: () => {
      if (needsCaptcha) setCaptchaReset((n) => n + 1);
    },
  });

  function change(next: string) {
    setUrl(next);
    setError(null);
    onUrlChange?.(next);
  }
  const field = useEarlyInput(change);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = destinationUrlSchema.safeParse(completeUrl(url));
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid URL");
      return;
    }
    if (!canCreate) {
      keepPendingUrl(parsed.data);
      router.push(withReturnPath("/sign-up", "/dashboard"));
      return;
    }
    if (needsCaptcha && !captchaToken) {
      setError("Please complete the captcha");
      return;
    }
    reset();
    execute({ destinationUrl: parsed.data, captchaToken });
  }

  const created = result.data;

  async function downloadQr() {
    if (!created) return;
    const dataUrl = await QRCode.toDataURL(created.link.shortUrl, {
      width: 1024,
      margin: 2,
      errorCorrectionLevel: created.link.qrEcc,
    });
    downloadDataUrl(dataUrl, `${created.link.code}-qr.png`);
  }

  return (
    <div className={cn("w-full space-y-4", large ? "mx-auto max-w-3xl" : "max-w-2xl")}>
      <form onSubmit={submit} className="space-y-2" noValidate>
        <Label htmlFor="quick-url" className="sr-only">
          Paste a long URL
        </Label>
        <div
          className={cn(
            "flex flex-col gap-2 rounded-xl border bg-card p-1.5 transition-shadow focus-within:border-primary focus-within:ring-4 focus-within:ring-ring/20 sm:flex-row sm:items-center",
            large ? "border-foreground/80 p-2 shadow-lifted dark:border-input" : "border-input",
          )}
        >
          <Input
            id="quick-url"
            name="url"
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="Paste a long URL…"
            value={url}
            ref={field}
            onChange={(e) => change(e.target.value)}
            className={cn(
              "border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent",
              large ? "h-13 px-4 text-lg md:text-lg" : "h-12 text-base",
            )}
            aria-invalid={!!error}
            aria-describedby={error ? "quick-url-error" : undefined}
          />
          <Button
            type="submit"
            size="lg"
            disabled={isPending}
            className={large ? "h-13 px-7 text-base" : "h-12 px-6"}
          >
            {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {canCreate ? "Shorten" : "Sign up to shorten"}
            <ArrowRight className="size-4" />
          </Button>
        </div>
        {needsCaptcha && canCreate ? (
          <Turnstile
            siteKey={turnstileSiteKey}
            nonce={nonce}
            onToken={setCaptchaToken}
            resetSignal={captchaReset}
          />
        ) : null}
        <p
          id="quick-url-error"
          role="alert"
          className={cn("min-h-5 text-sm text-destructive", large && "text-center")}
        >
          {error}
        </p>
      </form>

      {created ? (
        <Card
          key={created.link.id}
          data-testid="quick-result"
          className="animate-in gap-4 py-5 text-left duration-300 fade-in slide-in-from-top-2"
        >
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <a
                  href={created.link.shortUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block truncate font-mono text-lg font-medium text-primary underline-offset-4 hover:underline"
                  data-testid="quick-short-url"
                >
                  {created.link.shortUrl}
                </a>
                <p className="truncate text-sm text-muted-foreground">{created.link.destinationUrl}</p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <CopyButton value={created.link.shortUrl} />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowQr((v) => !v)}
                  aria-expanded={showQr}
                >
                  <QrCode className="size-4" /> QR
                </Button>
                {created.signedIn ? (
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/dashboard/links/${created.link.id}`}>
                      <BarChart3 className="size-4" /> Analytics
                    </Link>
                  </Button>
                ) : null}
              </div>
            </div>
            {showQr ? (
              <div className="flex flex-col items-center gap-3">
                <QrPreview value={created.link.shortUrl} ecc={created.link.qrEcc} />
                <Button variant="secondary" size="sm" onClick={downloadQr}>
                  Download PNG
                </Button>
              </div>
            ) : null}
            {!created.signedIn ? (
              <p className="border-t border-dashed pt-4 text-sm text-muted-foreground">
                {created.link.expiresAt
                  ? `This anonymous link expires on ${new Date(created.link.expiresAt).toLocaleString()}. `
                  : ""}
                <Link href="/sign-up" className="text-foreground underline underline-offset-4">
                  Create an account
                </Link>{" "}
                to keep it and see analytics. It will be added to your dashboard automatically.
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
