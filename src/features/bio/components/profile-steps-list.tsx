import { ChevronDown } from "lucide-react";
import { PROFILE_STEPS } from "@/lib/profile-steps";
import { cn } from "@/lib/utils";
import { SocialIcon } from "./social-icon";

/** Where each app keeps the link on a profile, one app open at a time. */
export function ProfileStepsList({ className, roomy = false }: { className?: string; roomy?: boolean }) {
  return (
    <ul className={cn("divide-y", className)}>
      {PROFILE_STEPS.map((app) => (
        <li key={app.platform}>
          <details className="group" name="profile-steps">
            <summary
              className={cn(
                "flex cursor-pointer list-none items-center gap-3 px-6 font-medium outline-none hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset [&::-webkit-details-marker]:hidden",
                roomy ? "py-5 text-lg" : "py-3.5 text-sm",
              )}
            >
              <SocialIcon platform={app.platform} className="size-4.5 shrink-0" />
              <span className="flex-1">{app.name}</span>
              <ChevronDown
                className="size-4 text-muted-foreground transition-transform group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <ol
              className={cn(
                "list-decimal space-y-1.5 pr-6 pb-4 pl-[4.25rem] marker:text-muted-foreground",
                !roomy && "text-sm",
              )}
            >
              {app.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            {"note" in app ? (
              <p className={cn("pr-6 pb-5 pl-[3.25rem] text-muted-foreground", !roomy && "text-sm")}>
                {app.note}
              </p>
            ) : null}
          </details>
        </li>
      ))}
    </ul>
  );
}
