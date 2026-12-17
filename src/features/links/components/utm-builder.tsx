"use client";

import { Megaphone } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { OptionGroup } from "./option-group";
import { UtmFields } from "./utm-fields";
import { applyUtm, readUtm, UTM_KEYS, type UtmValues } from "../utm";

/**
 * Edits the UTM parameters of `destinationUrl`. The builder never owns the URL: it writes the
 * result back through `onApply`, so the destination field stays the single source of truth.
 */
export function UtmBuilder({
  destinationUrl,
  onApply,
}: {
  destinationUrl: string;
  onApply: (url: string) => void;
}) {
  const [values, setValues] = useState<UtmValues>(() => readUtm(destinationUrl));
  const canApply = URL.canParse(destinationUrl);
  const result = applyUtm(destinationUrl, values);
  const unchanged = result === destinationUrl;

  // What the address carries now, not what is still being typed here.
  const current = readUtm(destinationUrl);
  const applied = UTM_KEYS.map((key) => current[key])
    .filter(Boolean)
    .join(", ");

  return (
    <OptionGroup
      icon={Megaphone}
      title="Campaign tracking (UTM)"
      hint="Tell Google Analytics where visits came from"
      summary={applied}
    >
      <p className="text-sm text-muted-foreground">
        Adds <span className="font-mono">utm_*</span> parameters to the long URL so Google Analytics can
        attribute visits to this campaign.
      </p>
      <UtmFields idPrefix="link" values={values} onChange={setValues} />
      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">Resulting URL</p>
        <p className="rounded-md bg-muted px-3 py-2 font-mono text-xs break-all" data-testid="utm-preview">
          {canApply ? result : "Enter a valid long URL above to preview."}
        </p>
      </div>
      <Button type="button" size="sm" disabled={!canApply || unchanged} onClick={() => onApply(result)}>
        Apply to long URL
      </Button>
    </OptionGroup>
  );
}
