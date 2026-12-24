import { Inbox, TriangleAlert } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="text-muted-foreground flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
      <Inbox className="size-8" />
      <p className="text-sm font-medium">{title}</p>
      {hint ? <p className="max-w-sm text-xs">{hint}</p> : null}
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center text-red-600 dark:text-red-400">
      <TriangleAlert className="size-8" />
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-2 p-4">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-3">
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} className="h-6 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}
