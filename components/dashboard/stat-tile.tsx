"use client";

import * as React from "react";
import { ArrowDownRight, ArrowUpRight } from "@/components/icons";
import { InfoTip } from "@/components/dashboard/analytics/viz";
import { formatNumber } from "@/components/dashboard/analytics/format";
import { SURFACE } from "@/components/dashboard/detail-header";

/** Change vs the previous period, e.g. "↑ 12% vs previous 30d". Neutral ink: more events is neither good nor bad. */
export function Delta({ now, prev, periodLabel }: { now: number; prev: number; periodLabel: string }) {
  const period = `vs ${periodLabel}`;
  if (prev === 0) return <span className="text-[12px] text-muted-foreground/70">{now > 0 ? `new ${period}` : period}</span>;
  const change = (now - prev) / prev;
  const Icon = change >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="flex items-center gap-0.5 text-[12px] text-muted-foreground" title={`${formatNumber(prev)} in the ${periodLabel}`}>
      <Icon className="size-3" />
      {Math.abs(change * 100).toFixed(Math.abs(change) >= 0.1 ? 0 : 1)}% {period}
    </span>
  );
}

const InGroup = React.createContext(false);

/** Several stats in ONE card, split by thin dividers (instead of a row of separate boxes). */
export function StatGroup({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const n = React.Children.toArray(children).filter(Boolean).length;
  const cols = n >= 5 ? "lg:grid-cols-5" : n === 4 ? "lg:grid-cols-4" : n === 3 ? "lg:grid-cols-3" : n === 2 ? "lg:grid-cols-2" : "";
  return (
    <InGroup.Provider value={true}>
      <div className={`grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-card ${cols} [&>*]:border-border max-lg:[&>*:nth-child(2n)]:border-l max-lg:[&>*:nth-child(n+3)]:border-t lg:divide-x lg:divide-border ${className}`}>{children}</div>
    </InGroup.Provider>
  );
}

export function StatTile({
  label,
  value,
  note,
  swatch,
  info,
  footer,
}: {
  label: string;
  value: string;
  note?: string;
  swatch?: string;
  /** Plain-language explanation shown behind an ⓘ next to the label. */
  info?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const grouped = React.useContext(InGroup);
  return (
    <div className={grouped ? "min-w-0 space-y-1.5 px-5 py-4" : `${SURFACE} space-y-1.5 p-4`}>
      <div className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
        {swatch && <span className="inline-block size-2.5 rounded-[3px]" style={{ background: swatch }} />}
        {label}
        {info && <InfoTip label={label}>{info}</InfoTip>}
      </div>
      <div className="flex min-w-0 items-baseline gap-2">
        <span className="whitespace-nowrap text-2xl font-semibold tabular-nums tracking-tight text-foreground">{value}</span>
        {note && (
          <span className="min-w-0 truncate text-[12px] text-muted-foreground" title={note}>
            {note}
          </span>
        )}
      </div>
      {footer}
    </div>
  );
}
