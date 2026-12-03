"use client";

import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { handleProblem, normalizeHandle } from "@/lib/bio";
import { cn } from "@/lib/utils";
import type { HandleCheck } from "@/server/services/bio.service";
import { checkBioHandleAction } from "../actions";

/** The page's address, checked against the ones already taken when you leave the field. */
export function HandleField<T extends FieldValues & { handle: string }>({
  control,
  siteUrl,
  current,
  initial,
}: {
  control: Control<T>;
  siteUrl: string;
  /** The handle this page already has, which needs no check. */
  current?: string;
  /** An answer that is already known when the field appears. */
  initial?: { handle: string; check: HandleCheck };
}) {
  const [status, setStatus] = useState(initial ?? null);
  const check = useAction(checkBioHandleAction, {
    onSuccess: ({ data, input }) => setStatus(data ? { handle: input.handle, check: data } : null),
  });

  function ask(raw: string) {
    const handle = normalizeHandle(raw);
    if (!handle || handle === current || handleProblem(handle)) setStatus(null);
    else check.execute({ handle });
  }

  return (
    <FormField
      control={control}
      name={"handle" as FieldPath<T>}
      render={({ field }) => {
        // An answer about another handle than the one in the field says nothing.
        const answer = status?.handle === normalizeHandle(field.value) ? status.check : null;
        return (
          <FormItem>
            <FormLabel>Handle</FormLabel>
            <div className="flex items-center">
              <span className="flex h-9 items-center rounded-l-lg border border-r-0 border-input bg-muted px-3 font-mono text-sm text-muted-foreground">
                {siteUrl.replace(/^https?:\/\//, "")}/@
              </span>
              <FormControl>
                <Input
                  className="rounded-l-none font-mono"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  {...field}
                  onBlur={(event) => {
                    field.onBlur();
                    ask(event.target.value);
                  }}
                />
              </FormControl>
            </div>
            <p
              aria-live="polite"
              className={cn("min-h-4 text-xs", answer?.available ? "text-success" : "text-destructive")}
              data-testid="handle-status"
            >
              {check.isPending ? "Checking…" : answer ? (answer.available ? "Available" : answer.reason) : ""}
            </p>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
