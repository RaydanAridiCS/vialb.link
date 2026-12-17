"use client";

import { Check, Share2 } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** Copies text also where the clipboard is blocked, as in the browsers inside Instagram and TikTok. */
async function copy(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const field = document.createElement("textarea");
    field.value = text;
    field.readOnly = true;
    field.style.cssText = "position:fixed;opacity:0";
    document.body.append(field);
    field.select();
    const done = document.execCommand("copy");
    field.remove();
    if (!done) throw new Error("Copying is blocked");
  }
}

/** Opens the phone's share menu, or copies the address where there is none. */
export function ShareButton({
  title,
  inert,
  className,
  style,
}: {
  title: string;
  inert: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const [copied, setCopied] = useState(false);
  const box = cn("grid size-11 place-items-center rounded-full", className);
  if (inert) {
    return (
      <span className={box} style={style} aria-hidden>
        <Share2 className="size-4" />
      </span>
    );
  }

  async function share() {
    const url = location.origin + location.pathname;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title, url });
        return;
      }
      await copy(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Closing the share menu also ends up here, and there is nothing to say about it.
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      aria-label="Share this page"
      className={cn("cursor-pointer transition-opacity hover:opacity-85", box)}
      style={style}
    >
      {copied ? <Check className="size-4" aria-hidden /> : <Share2 className="size-4" aria-hidden />}
      <span role="status" className="sr-only">
        {copied ? "Link copied" : ""}
      </span>
    </button>
  );
}
