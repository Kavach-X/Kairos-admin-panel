"use client";

import * as React from "react";
import { Search, X } from "@/components/icons";

/** Building blocks shared by the list pages (devices, vendors, customers, tickets, models). */

export function PageHeader({
  title,
  count,
  subtitle,
  actions,
}: {
  title: string;
  /** Shown next to the title, like "Devices 248". */
  count?: number;
  /** One short line. Long explanations belong in an ⓘ, not under every title. */
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="flex items-baseline gap-2 text-xl font-semibold tracking-tight text-foreground">
          {title}
          {count !== undefined && <span className="text-base font-medium tabular-nums text-muted-foreground">{count.toLocaleString("en-IN")}</span>}
        </h1>
        {subtitle && <p className="mt-1 max-w-2xl truncate text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export interface TabItem<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/** The segmented-control look shared by every tab group: a grey track, the active item a white chip. Corners nest (8px track, 6px chip). */
export const SEGMENT_TRACK = "inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-0.5 [scrollbar-width:none]";
export const segmentItem = (selected: boolean) =>
  `flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs transition-colors ${selected ? "bg-card font-medium text-foreground shadow-[0_1px_2px_rgba(16,24,40,0.08),0_0_0_1px_rgba(16,24,40,0.04)]" : "text-muted-foreground hover:text-foreground"}`;

/** Status filter as a segmented control. "All" should be the first tab. */
export function StatusTabs<T extends string>({
  tabs,
  active,
  onChange,
  label,
}: {
  tabs: Array<TabItem<T>>;
  active: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className={SEGMENT_TRACK} role="tablist" aria-label={label}>
      {tabs.map((t) => {
        const selected = t.value === active;
        return (
          <button
            key={t.value}
            role="tab"
            type="button"
            aria-selected={selected}
            onClick={() => onChange(t.value)}
            className={segmentItem(selected)}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={`text-[11px] tabular-nums ${selected ? "text-muted-foreground" : "text-muted-foreground/70"}`}>
                {t.count.toLocaleString("en-IN")}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** One field look for search: exactly as tall as a small button (32px), so it lines up with anything beside it. */
export function SearchBox({
  value,
  onChange,
  placeholder,
  className = "w-full sm:w-64",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onChange("");
        }}
        className="h-8 w-full rounded-md border border-border bg-background pl-8 pr-8 text-xs text-foreground shadow-xs outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

/**
 * The bar at the top of a list card: status tabs on the left, search and filters on the right, on one line.
 * Without tabs, the left side says what the list holds ("8 models"), so it never sits empty.
 * Page-level actions (Create, Register) stay in the page header, never here.
 */
export function ListToolbar({ tabs, summary, children }: { tabs?: React.ReactNode; summary?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-b border-border px-3 py-2.5 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0">{tabs ?? (summary !== undefined && <p className="px-1.5 text-xs font-medium text-foreground">{summary}</p>)}</div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** A list in one card: toolbar, table, optional footer. */
export function DataCard({ toolbar, footer, children, className = "" }: { toolbar?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`overflow-hidden rounded-lg border border-border bg-card ${className}`}>
      {toolbar}
      <div className="overflow-x-auto">{children}</div>
      {footer && <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-[12px] text-muted-foreground">{footer}</div>}
    </section>
  );
}

/** Table row shown when a list (or its filtered view) is empty. */
export function EmptyTableRow({
  colSpan,
  icon: Icon,
  title,
  hint,
}: {
  colSpan: number;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  hint: string;
}) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-14 text-center">
        <Icon className="mx-auto mb-2 size-8 stroke-1 text-muted-foreground/50" />
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      </td>
    </tr>
  );
}

/** Counts per value of `key`, for tab badges. */
export function countBy<T>(items: T[], key: (item: T) => string | null | undefined) {
  const counts: Record<string, number> = {};
  for (const item of items) {
    const k = key(item);
    if (k) counts[k] = (counts[k] ?? 0) + 1;
  }
  return counts;
}
