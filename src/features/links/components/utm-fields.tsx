"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { emptyUtm, UTM_KEYS, UTM_PRESETS, type UtmKey, type UtmValues } from "../utm";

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

/** The five campaign fields with ready-made pairs, shared by the link form and the public builder. */
export function UtmFields({
  idPrefix,
  values,
  onChange,
}: {
  idPrefix: string;
  values: UtmValues;
  onChange: (values: UtmValues) => void;
}) {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {UTM_PRESETS.map((preset) => (
          <Button
            key={preset.id}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onChange({ ...emptyUtm(), ...values, ...preset.values })}
          >
            {preset.label}
          </Button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {UTM_KEYS.map((key) => (
          <div key={key} className="space-y-2">
            <Label htmlFor={`${idPrefix}-${key}`}>{FIELD_LABELS[key]}</Label>
            <Input
              id={`${idPrefix}-${key}`}
              value={values[key]}
              placeholder={FIELD_PLACEHOLDERS[key]}
              autoComplete="off"
              onChange={(event) => onChange({ ...values, [key]: event.target.value })}
            />
          </div>
        ))}
      </div>
    </>
  );
}
