"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown } from "@/components/icons";

/** A small "Last 7 days ▾" dropdown for a card header. Writes its value to the URL, so the server renders that range. */
export function RangeSelect({ param, value, options }: { param: string; value: number; options: Array<{ value: number; label: string }> }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = React.useTransition();
  return (
    <label className={`relative inline-flex items-center ${pending ? "opacity-60" : ""}`}>
      <span className="sr-only">Range</span>
      <select
        value={value}
        onChange={(e) => {
          const next = new URLSearchParams(params.toString());
          next.set(param, e.target.value);
          start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
        }}
        className="h-7 appearance-none rounded-md border border-border bg-background pl-2.5 pr-7 text-[12px] font-medium text-foreground shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 size-3.5 text-muted-foreground" />
    </label>
  );
}
