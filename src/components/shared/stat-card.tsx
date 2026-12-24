import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: "default" | "positive" | "negative" | "warning";
}) {
  const toneClass = {
    default: "text-foreground",
    positive: "text-emerald-600 dark:text-emerald-400",
    negative: "text-red-600 dark:text-red-400",
    warning: "text-amber-600 dark:text-amber-400",
  }[tone];

  return (
    <Card className="min-w-0 gap-0 py-4">
      <CardContent className="min-w-0 px-4">
        <div className="flex items-start justify-between gap-2">
          <p className="text-muted-foreground truncate text-xs font-medium tracking-wide uppercase">
            {label}
          </p>
          {Icon ? <Icon className="text-muted-foreground size-4 shrink-0" /> : null}
        </div>
        <p className={cn("mt-2 truncate text-xl font-semibold tabular-nums sm:text-2xl", toneClass)}>
          {value}
        </p>
        {hint ? <p className="text-muted-foreground mt-1 truncate text-xs">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}
