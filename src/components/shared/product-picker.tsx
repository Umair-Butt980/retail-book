"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { money } from "@/lib/format";
import type { Product } from "@/types";

/**
 * Searchable product dropdown. When `onCreate` is given, the list starts with
 * an "Add new product" row so stock can be created without leaving the form —
 * kept at the top so it stays in reach however long the catalogue gets.
 */
export function ProductPicker({
  products,
  value,
  onSelect,
  onCreate,
  placeholder = "Choose product",
  triggerId,
}: {
  products: Product[];
  value: string;
  onSelect: (product: Product) => void;
  onCreate?: () => void;
  placeholder?: string;
  /** Lets a form move keyboard focus onto this picker. */
  triggerId?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = products.find((p) => p._id === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={triggerId}
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          <span
            className={cn("truncate", !selected && "text-muted-foreground")}
          >
            {selected
              ? `${selected.name}${selected.sku ? ` · ${selected.sku}` : ""}`
              : placeholder}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[--radix-popover-trigger-width] p-0"
        align="start"
      >
        <Command>
          <CommandInput placeholder="Search products…" />
          <CommandList>
            <CommandEmpty>
              <p className="text-muted-foreground px-2 py-3 text-sm">
                No product found.
              </p>
            </CommandEmpty>

            {/* Kept at the top so it is reachable without scrolling a long list. */}
            {onCreate ? (
              <>
                <CommandGroup>
                  <CommandItem
                    // Stays visible whatever has been typed into the search.
                    value="__create__ add new product"
                    onSelect={() => {
                      setOpen(false);
                      onCreate();
                    }}
                  >
                    <Plus className="size-4" />
                    <span className="font-medium">Add new product</span>
                  </CommandItem>
                </CommandGroup>
                <CommandSeparator />
              </>
            ) : null}

            <CommandGroup>
              {products.map((product) => (
                <CommandItem
                  key={product._id}
                  value={`${product.name} ${product.sku}`}
                  onSelect={() => {
                    onSelect(product);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "size-4",
                      product._id === value ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {product.name}
                    {product.sku ? (
                      <span className="text-muted-foreground ml-2 text-xs uppercase">
                        {product.sku}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {money(product.costPrice)}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
