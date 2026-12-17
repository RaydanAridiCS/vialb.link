"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { completeUrl, keepPendingUrl, readTypedUrl } from "@/lib/typed-url";
import { useEarlyInput } from "@/lib/use-early-input";
import { applyUtm, emptyUtm, readUtm, tidyUtm, UTM_KEYS, type UtmValues } from "../utm";
import { UtmFields } from "./utm-fields";

/** The campaign link builder on its own, for people without an account. Nothing is sent anywhere. */
export function UtmTool({ signedIn }: { signedIn: boolean }) {
  const id = useId();
  const [typed, setTyped] = useState("");
  const [values, setValues] = useState<UtmValues>(emptyUtm);
  const address = readTypedUrl(typed);
  const filled = UTM_KEYS.filter((key) => values[key].trim() !== "");
  const result = address && filled.length > 0 ? applyUtm(completeUrl(typed), values) : null;
  const tidy = tidyUtm(values);

  function change(next: string) {
    setTyped(next);
    // An address that already carries campaign values fills the fields it names.
    const found = readUtm(completeUrl(next));
    if (UTM_KEYS.some((key) => found[key] !== "")) {
      setValues((current) => ({ ...current, ...onlyFilled(found) }));
    }
  }
  const field = useEarlyInput(change);
  const untidy = UTM_KEYS.some((key) => tidy[key] !== values[key].trim());

  return (
    <div className="grid overflow-hidden rounded-2xl border bg-card shadow-paper lg:grid-cols-[1.35fr_1fr]">
      <div className="space-y-5 p-5 sm:p-7">
        <div className="space-y-2">
          <Label htmlFor={`${id}-url`}>Where the link goes</Label>
          <Input
            id={`${id}-url`}
            type="url"
            inputMode="url"
            autoComplete="off"
            className="h-12 text-base"
            placeholder="shop.example.com/spring"
            value={typed}
            ref={field}
            onChange={(event) => change(event.target.value)}
            aria-describedby={`${id}-url-hint`}
          />
          <p id={`${id}-url-hint`} className="text-sm text-muted-foreground empty:hidden">
            {typed.trim() !== "" && !address ? "Enter a web address, such as example.com/spring" : null}
          </p>
        </div>
        <UtmFields idPrefix={id} values={values} onChange={setValues} />
        {untidy ? (
          <p
            className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground"
            role="status"
          >
            &ldquo;Email&rdquo; and &ldquo;email&rdquo; are counted as two sources.
            <Button type="button" size="sm" variant="outline" onClick={() => setValues(tidy)}>
              Use lower case and hyphens
            </Button>
          </p>
        ) : null}
      </div>
      <div className="flex flex-col justify-between gap-8 bg-stage p-5 text-stage-foreground sm:p-7">
        <div>
          <h2 className="font-display text-2xl">Your campaign link</h2>
          <p className="mt-4 font-mono text-sm leading-relaxed break-all" data-testid="utm-result">
            {result ? <Marked url={result} /> : null}
          </p>
          {result ? null : (
            <p className="mt-4 text-stage-foreground/80">
              {address
                ? "Add a source, such as the app or newsletter the link goes in."
                : "Fill in the address and at least a source. The finished link appears here."}
            </p>
          )}
        </div>
        {result ? (
          <div className="space-y-4">
            <p className="text-sm text-stage-foreground/80">
              {result.length} characters. A short link hides them and counts the clicks as well.
            </p>
            <div className="flex flex-wrap gap-2">
              <CopyButton
                value={result}
                label="Copy link"
                size="default"
                className="border-stage-foreground/40 bg-transparent text-stage-foreground hover:bg-stage-foreground/10 hover:text-stage-foreground dark:bg-transparent"
              />
              <Button className="bg-stage-foreground text-stage hover:bg-white" asChild>
                <Link href={signedIn ? "/dashboard" : "/sign-up"} onClick={() => keepPendingUrl(result)}>
                  Make it short <ArrowRight className="size-4" aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function onlyFilled(values: UtmValues): Partial<UtmValues> {
  return Object.fromEntries(UTM_KEYS.filter((key) => values[key] !== "").map((key) => [key, values[key]]));
}

/** The address with the added part standing out. */
function Marked({ url }: { url: string }) {
  return url.split(/(utm_[a-z]+=[^&#]*)/).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="text-leaf">
        {part}
      </span>
    ) : (
      <span key={index} className="opacity-85">
        {part}
      </span>
    ),
  );
}
