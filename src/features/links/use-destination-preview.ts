"use client";

import { useAction } from "next-safe-action/hooks";
import { useEffect, useState } from "react";
import type { DestinationPreviewDto } from "@/server/services/link-preview.service";
import { destinationPreviewAction } from "./actions";

const TYPING_PAUSE_MS = 700;

export interface DestinationPreview {
  /** What the page says about itself; `null` until it was read. */
  preview: DestinationPreviewDto | null;
  isReading: boolean;
  /** Asks the website again. */
  refresh: () => void;
}

function isComplete(url: string): boolean {
  return /^https?:\/\/[^/]+\.[^/]{2,}|^https?:\/\/[\d.]+:\d+/i.test(url) && URL.canParse(url);
}

/** Reads the page behind an address once its typing pauses. `null` when this instance does not read pages. */
export function useDestinationPreview({
  url,
  linkId,
  initial,
  enabled,
}: {
  url: string;
  linkId?: string;
  initial: DestinationPreviewDto | null;
  enabled: boolean;
}): DestinationPreview {
  const [found, setFound] = useState(initial);
  const { executeAsync, isExecuting } = useAction(destinationPreviewAction);

  const current = found?.url === url ? found : null;
  const wanted = enabled && !current && isComplete(url);

  async function read(target: string, again: boolean) {
    const result = await executeAsync({ url: target, linkId, again });
    const preview = result.data?.preview;
    // An address that could not be read counts as read, so it is not asked for again and again.
    setFound({
      ...(preview ?? { reached: false, title: null, description: null, imageUrl: null }),
      url: target,
    });
  }

  useEffect(() => {
    if (!wanted) return;
    const timer = setTimeout(() => void read(url, false), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `read` only wraps the stable action and setter
  }, [wanted, url]);

  return { preview: enabled ? current : null, isReading: isExecuting, refresh: () => void read(url, true) };
}
