import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="min-w-0 grow basis-[min(100%,24rem)] space-y-1.5">
        <h1 className="truncate font-display text-[2rem] leading-tight sm:text-[2.5rem]">{title}</h1>
        {description ? (
          <div className="max-w-2xl text-[0.95rem] text-muted-foreground">{description}</div>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
