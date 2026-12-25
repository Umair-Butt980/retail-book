"use client";

import { useState } from "react";
import { CalendarRange, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { addDays, dayKey, parseDayKey } from "@/lib/date";
import { formatDate } from "@/lib/format";

export type DateRange = { from?: string; to?: string };

export const ALL_TIME: DateRange = {};

const PRESETS = [
  { key: "today", label: "Today", days: 0 },
  { key: "week", label: "7 days", days: 6 },
  { key: "month", label: "30 days", days: 29 },
  { key: "quarter", label: "90 days", days: 89 },
] as const;

function labelFor(range: DateRange) {
  if (!range.from && !range.to) return "All time";
  if (range.from && range.to) {
    return range.from === range.to
      ? formatDate(range.from)
      : `${formatDate(range.from)} – ${formatDate(range.to)}`;
  }
  return range.from ? `From ${formatDate(range.from)}` : `Until ${formatDate(range.to!)}`;
}

/** Preset buttons plus a custom from/to, shared by the screens that filter by date. */
export function DateRangeFilter({
  value,
  onChange,
}: {
  value: DateRange;
  onChange: (range: DateRange) => void;
}) {
  const [open, setOpen] = useState(false);
  const [today] = useState(() => dayKey());
  const [draft, setDraft] = useState<DateRange>(value);

  const isAllTime = !value.from && !value.to;

  function applyPreset(days: number) {
    onChange({ from: dayKey(addDays(parseDayKey(today), -days)), to: today });
    setOpen(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      {PRESETS.map((preset) => {
        const from = dayKey(addDays(parseDayKey(today), -preset.days));
        const active = value.from === from && value.to === today;
        return (
          <Button
            key={preset.key}
            size="sm"
            variant={active ? "default" : "outline"}
            onClick={() => applyPreset(preset.days)}
          >
            {preset.label}
          </Button>
        );
      })}

      <Popover
        open={open}
        onOpenChange={(next) => {
          if (next) setDraft(value);
          setOpen(next);
        }}
      >
        <PopoverTrigger asChild>
          <Button size="sm" variant="outline">
            <CalendarRange className="size-4" />
            {isAllTime ? "Custom" : labelFor(value)}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 space-y-3" align="end">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="range-from" className="text-xs">
                From
              </Label>
              <Input
                id="range-from"
                type="date"
                max={draft.to || today}
                value={draft.from ?? ""}
                onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value || undefined }))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="range-to" className="text-xs">
                To
              </Label>
              <Input
                id="range-to"
                type="date"
                min={draft.from}
                value={draft.to ?? ""}
                onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value || undefined }))}
              />
            </div>
          </div>
          <div className="flex justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onChange(ALL_TIME);
                setOpen(false);
              }}
            >
              All time
            </Button>
            <Button
              size="sm"
              onClick={() => {
                onChange(draft);
                setOpen(false);
              }}
            >
              Apply
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      {!isAllTime ? (
        <Button size="sm" variant="ghost" onClick={() => onChange(ALL_TIME)} aria-label="Clear date filter">
          <X className="size-4" />
        </Button>
      ) : null}
    </div>
  );
}

export { labelFor as dateRangeLabel };
