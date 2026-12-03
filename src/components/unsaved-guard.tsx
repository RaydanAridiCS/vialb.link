"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ConfirmDialog } from "./confirm-dialog";

/**
 * Asks before unsaved changes are lost: the browser's own question when the tab is closed or reloaded, ours when a link
 * inside the site is followed. The browser's Back button is not covered; pages cannot hold it back reliably.
 */
export function UnsavedGuard({ dirty }: { dirty: boolean }) {
  const router = useRouter();
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link?.href || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin) return; // the browser asks for those
      if (url.pathname === location.pathname && url.search === location.search) return;
      event.preventDefault();
      event.stopPropagation();
      setTarget(url.pathname + url.search + url.hash);
    };
    window.addEventListener("beforeunload", beforeUnload);
    // On window and in the capture phase, so it runs before the link's own click handler.
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  return (
    <ConfirmDialog
      confirmation={
        target === null
          ? null
          : {
              title: "Leave without saving?",
              description: "Your changes on this page are not saved yet.",
              action: "Leave",
              cancel: "Keep editing",
              destructive: true,
              onConfirm: () => router.push(target),
            }
      }
      onClose={() => setTarget(null)}
    />
  );
}
