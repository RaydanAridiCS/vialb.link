"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { PageMessage } from "./states";

export interface RouteErrorProps {
  error: unknown;
  retry: () => void;
}

/** For `error.tsx` inside a section: the page failed, the menu around it still works. */
export function RouteError({
  error,
  retry,
  home,
}: RouteErrorProps & { home: { href: string; label: string } }) {
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;
  return (
    <PageMessage
      title="This page could not be loaded"
      actions={
        <>
          <Button disabled={pending} onClick={() => startTransition(() => retry())}>
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            Try again
          </Button>
          <Button variant="outline" asChild>
            <Link href={home.href}>{home.label}</Link>
          </Button>
        </>
      }
    >
      <p role="alert">
        Something went wrong on our side, and it has been logged. Your data was not changed by opening this
        page.
      </p>
      {digest ? <p className="font-mono text-xs">Reference: {digest}</p> : null}
    </PageMessage>
  );
}
