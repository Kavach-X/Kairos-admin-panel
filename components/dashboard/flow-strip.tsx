"use client";

import * as React from "react";
import { ChevronRight } from "@/components/icons";

export interface FlowStep<T extends string> {
  value: T;
  label: string;
  count: number;
  /** A short line under the count: what this stage means, or what is wrong in it. */
  note?: React.ReactNode;
  /** Draw attention (something here needs a person). */
  alert?: boolean;
}

/**
 * The lifecycle of a thing as one strip of stages, left to right, with how many are in each. Clicking a stage filters the
 * list below. `aside` holds stages off the main path (repair, returned), shown after a divider.
 */
export function FlowStrip<T extends string>({ label, steps, aside = [], active, onSelect }: { label: string; steps: FlowStep<T>[]; aside?: FlowStep<T>[]; active: T | string; onSelect: (v: T) => void }) {
  const cell = (s: FlowStep<T>, i: number, last: boolean) => {
    const on = active === s.value;
    return (
      <li key={s.value} className="relative flex min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onSelect(s.value)}
          aria-pressed={on}
          className={`flex w-full min-w-0 flex-col items-start gap-0.5 px-4 py-3 text-left transition-colors ${on ? "bg-muted/60" : "hover:bg-muted/30"}`}
        >
          <span className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
            {i >= 0 && <span className="font-mono text-[11px] text-muted-foreground/60">{i + 1}</span>}
            {s.label}
            {s.alert && <span className="size-1.5 rounded-full bg-amber-500" aria-label="needs attention" />}
          </span>
          <span className={`font-mono text-xl font-semibold tabular-nums tracking-tight ${on ? "text-foreground" : "text-foreground/85"}`}>{s.count.toLocaleString("en-IN")}</span>
          {s.note && <span className="truncate text-[12px] text-muted-foreground">{s.note}</span>}
          {on && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground" aria-hidden="true" />}
        </button>
        {!last && <ChevronRight className="absolute -right-2 top-1/2 z-10 size-4 -translate-y-1/2 rounded-full bg-card text-muted-foreground/50" aria-hidden="true" />}
      </li>
    );
  };
  return (
    <nav aria-label={label} className="overflow-x-auto rounded-lg border border-border/70 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <ol className="flex min-w-[640px] divide-x divide-border/60">
        {steps.map((s, i) => cell(s, i, i === steps.length - 1))}
        {aside.length > 0 && (
          <li className="flex flex-[1.2] divide-x divide-border/60 border-l-2 border-dashed border-l-border bg-muted/10">
            <ol className="flex w-full divide-x divide-border/60">{aside.map((s) => cell(s, -1, true))}</ol>
          </li>
        )}
      </ol>
    </nav>
  );
}
