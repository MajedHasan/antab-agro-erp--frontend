"use client";

import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type FinancialAccountOption = {
  _id: string;
  code: string;
  name: string;
  type: string;
  parent?: string;
};

type Props = {
  accounts: FinancialAccountOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
};

export default function AccountMultiSelect({
  accounts,
  selected,
  onChange,
  placeholder = "Choose account heads",
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const labels = useMemo(
    () => new Map(accounts.map((account) => [account._id, account])),
    [accounts],
  );
  const depths = useMemo(() => {
    const parents = new Map(accounts.map((account) => [account._id, account.parent]));
    return new Map(
      accounts.map((account) => {
        let depth = 0;
        let parentId = account.parent;
        const visited = new Set([account._id]);
        while (parentId && !visited.has(parentId)) {
          visited.add(parentId);
          depth += 1;
          parentId = parents.get(parentId);
        }
        return [account._id, depth];
      }),
    );
  }, [accounts]);
  const filtered = useMemo(() => {
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return accounts.filter((account) => {
      const text = `${account.code} ${account.name} ${account.type} ${labels.get(account.parent || "")?.name || ""}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [accounts, labels, query]);
  const toggle = (id: string) => {
    onChange(
      selected.includes(id)
        ? selected.filter((item) => item !== id)
        : [...selected, id],
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-expanded={open}
          className="h-auto min-h-10 w-full justify-between whitespace-normal text-left font-normal"
        >
          <span className="line-clamp-2 text-sm text-slate-700">
            {selected.length
              ? selected
                  .map((id) => labels.get(id))
                  .filter(Boolean)
                  .map((account) => `${account!.code} · ${account!.name}`)
                  .join(", ")
              : placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-slate-400" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(34rem,calc(100vw-2rem))] p-0" align="start">
        <Command shouldFilter={false}>
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <CommandInput
              className="pl-9"
              placeholder="Search account code or name"
              value={query}
              onValueChange={setQuery}
            />
          </div>
          <CommandList className="max-h-72">
            <CommandEmpty>No account heads match that search.</CommandEmpty>
            <CommandGroup>
              {filtered.map((account) => {
                const isSelected = selected.includes(account._id);
                const parent = account.parent ? labels.get(account.parent) : undefined;
                return (
                  <CommandItem
                    key={account._id}
                    value={account._id}
                    onSelect={() => toggle(account._id)}
                    className="gap-2 py-2"
                    style={{ paddingLeft: `${8 + Math.min(depths.get(account._id) || 0, 6) * 12}px` }}
                  >
                    <span
                      className={cn(
                        "flex h-4 w-4 items-center justify-center rounded border",
                        isSelected
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300",
                      )}
                    >
                      {isSelected && <Check className="h-3 w-3" />}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      <span className="mr-2 font-mono text-xs text-slate-500">
                        {account.code}
                      </span>
                      <span className="text-sm">{account.name}</span>
                    </span>
                    <span className="max-w-36 truncate text-[10px] text-slate-400">
                      {parent ? `${parent.code} ${parent.name} · ` : ""}{account.type}
                    </span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
          <div className="flex items-center justify-between border-t px-3 py-2 text-xs text-slate-500">
            <span>{filtered.length} of {accounts.length} accounts · {selected.length} selected</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => onChange([])}
            >
              Clear
            </Button>
          </div>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
