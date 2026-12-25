"use client";

import { useId, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** For showing what the choice looks like on its own label, e.g. a font. */
  style?: CSSProperties;
}

/** A few options side by side. Native radio buttons underneath, so arrow keys and screen readers work as expected. */
export function ChoiceGroup<T extends string>({
  legend,
  hint,
  options,
  value,
  onChange,
  className,
}: {
  legend: string;
  hint?: string;
  options: readonly Choice<T>[];
  /** `null` while nothing is picked. */
  value: T | null;
  onChange: (value: T) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <fieldset className={className} aria-describedby={hint ? `${id}-hint` : undefined}>
      <legend className="mb-2 text-sm leading-none font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="relative cursor-pointer">
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "block rounded-md border px-3.5 py-2 text-sm hover:bg-muted",
                "peer-checked:border-primary peer-checked:ring-1 peer-checked:ring-primary",
                "peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
              )}
              style={option.style}
            >
              {option.label}
            </span>
          </label>
        ))}
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="mt-2 text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </fieldset>
  );
}
