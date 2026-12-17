"use client";

import { useEffect, useState } from "react";

const read = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the picture"));
    reader.readAsDataURL(blob);
  });

/**
 * A picture of this site as a `data:` address, for use inside an SVG that is itself shown as a picture: browsers let
 * such an SVG load nothing. `null` until it is there.
 */
export function useDataUrl(url: string | null): string | null {
  const [loaded, setLoaded] = useState<{ url: string; data: string } | null>(null);
  const ready = url === null || url.startsWith("data:");
  useEffect(() => {
    if (ready || url === null) return;
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then((response) => (response.ok ? response.blob() : Promise.reject(new Error("Not found"))))
      .then(read)
      .then((data) => setLoaded({ url, data }))
      .catch(() => undefined);
    return () => controller.abort();
  }, [url, ready]);
  if (ready) return url;
  return loaded?.url === url ? loaded.data : null;
}
