"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { handleProblem, normalizeHandle } from "@/lib/bio";
import { withReturnPath } from "@/lib/return-path";
import { useEarlyInput } from "@/lib/use-early-input";

/**
 * Takes the wanted name along to the "create your page" step, through sign-up when needed. Whether it is free is only
 * checked there: answering that here would also tell strangers about pages that are not published.
 */
export function ClaimHandle({ host, signedIn }: { host: string; signedIn: boolean }) {
  const id = useId();
  const router = useRouter();
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const field = useEarlyInput(setValue);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const handle = normalizeHandle(value);
    const found = handle ? handleProblem(handle) : "Enter the name you want";
    setProblem(found);
    if (found) return;
    const create = `/dashboard/bio?handle=${handle}`;
    router.push(signedIn ? create : withReturnPath("/sign-up", create));
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-xl space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        Pick your address
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex min-w-0 flex-1 items-center rounded-lg border border-input bg-card focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-ring/20">
          <span className="shrink-0 pl-4 font-mono text-sm text-muted-foreground" aria-hidden>
            {host}/@
          </span>
          <Input
            id={id}
            className="h-12 border-0 bg-transparent pl-0.5 font-mono shadow-none focus-visible:ring-0 dark:bg-transparent"
            placeholder="yourname"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            ref={field}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setProblem(null);
            }}
            aria-invalid={problem !== null}
            aria-describedby={`${id}-problem`}
          />
        </div>
        <Button type="submit" size="lg" className="h-12 px-6">
          Create my page <ArrowRight className="size-4" aria-hidden />
        </Button>
      </div>
      <p id={`${id}-problem`} role="alert" className="min-h-5 text-sm text-destructive">
        {problem}
      </p>
    </form>
  );
}
