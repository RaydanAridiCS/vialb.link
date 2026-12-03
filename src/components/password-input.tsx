"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** A password field that can be read back, so people do not have to guess what they typed. */
export function PasswordInput({ className, ...props }: Omit<React.ComponentProps<"input">, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={shown ? "text" : "password"} className={cn("pr-14", className)} />
      <button
        type="button"
        aria-pressed={shown}
        aria-label={shown ? "Hide characters" : "Show characters"}
        onClick={() => setShown(!shown)}
        className="absolute inset-y-0 right-0 rounded-r-lg px-3 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-4 focus-visible:ring-ring/25"
      >
        {shown ? "Hide" : "Show"}
      </button>
    </div>
  );
}
