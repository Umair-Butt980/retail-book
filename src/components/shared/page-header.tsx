export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 print:hidden">
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-semibold tracking-tight">{title}</h1>
        {description ? <p className="text-muted-foreground mt-1 text-sm">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/**
 * Standard page padding. Full-bleed by design — a shop screen is usually the
 * only thing on the monitor, so there is no reason to waste the width.
 */
export function PageShell({ children }: { children: React.ReactNode }) {
  return <div className="w-full min-w-0 space-y-5 p-4 sm:p-6">{children}</div>;
}
