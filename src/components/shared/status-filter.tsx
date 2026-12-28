"use client";

import { Archive, ArchiveRestore } from "lucide-react";
import { Button } from "@/components/ui/button";

export type ArchiveStatus = "active" | "archived" | "all";

const OPTIONS: { key: ArchiveStatus; label: string }[] = [
  { key: "active", label: "In use" },
  { key: "archived", label: "Archived" },
  { key: "all", label: "All" },
];

/** Switches a list between what's in use and what has been put away. */
export function StatusFilter({
  value,
  onChange,
}: {
  value: ArchiveStatus;
  onChange: (status: ArchiveStatus) => void;
}) {
  return (
    <div className="flex gap-1">
      {OPTIONS.map((option) => (
        <Button
          key={option.key}
          size="sm"
          variant={value === option.key ? "default" : "outline"}
          onClick={() => onChange(option.key)}
        >
          {option.key === "archived" ? <Archive className="size-4" /> : null}
          {option.label}
        </Button>
      ))}
    </div>
  );
}

/** Explains why a list is showing archived records. */
export function ArchivedNotice({ what }: { what: string }) {
  return (
    <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-2 text-xs">
      Archived {what} are kept because they appear in bills, purchases or the ledger — removing them
      would leave those records pointing at nothing. They are hidden from day-to-day screens, and can
      be restored at any time.
    </p>
  );
}

export { ArchiveRestore as RestoreIcon };
