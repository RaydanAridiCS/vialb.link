"use client";

import { Megaphone } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionGroup } from "./option-group";
import { applyUtm, emptyUtm, readUtm, UTM_KEYS, UTM_PRESETS, type UtmKey, type UtmValues } from "../utm";

const FIELD_LABELS: Record<UtmKey, string> = {
  utm_source: "Source",
  utm_medium: "Medium",
  utm_campaign: "Campaign",
  utm_term: "Term",
  utm_content: "Content",
};

const FIELD_PLACEHOLDERS: Record<UtmKey, string> = {
  utm_source: "newsletter",
  utm_medium: "email",
  utm_campaign: "spring-sale",
  utm_term: "running-shoes",
  utm_content: "header-button",
};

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

  function set(key: UtmKey, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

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
      <div className="flex flex-wrap gap-2">
        {UTM_PRESETS.map((preset) => (
          <Button
            key={preset.id}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setValues({ ...emptyUtm(), ...values, ...preset.values })}
          >
            {preset.label}
          </Button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {UTM_KEYS.map((key) => (
          <div key={key} className="space-y-2">
            <Label htmlFor={`link-${key}`}>{FIELD_LABELS[key]}</Label>
            <Input
              id={`link-${key}`}
              value={values[key]}
              placeholder={FIELD_PLACEHOLDERS[key]}
              autoComplete="off"
              onChange={(e) => set(key, e.target.value)}
            />
          </div>
        ))}
      </div>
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
