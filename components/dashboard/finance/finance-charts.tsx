"use client";

import * as React from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { compactRupees, formatRupees } from "./finance-ui";

/** Stacked monthly columns in rupees. Loaded lazily (recharts is heavy), like the other charts in the panel. */
export interface MonthlySeries {
  key: string;
  label: string;
  color: string;
}

export function MonthlyBars({ data, series, heightClass = "h-56" }: { data: Array<{ label: string } & Record<string, number | string>>; series: MonthlySeries[]; heightClass?: string }) {
  const empty = data.every((d) => series.every((s) => !d[s.key]));
  if (empty) {
    return <div className={`flex ${heightClass} items-center justify-center text-xs text-muted-foreground`}>Nothing to show for these months yet.</div>;
  }
  return (
    <div className={heightClass}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.5} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
          <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={(v: number) => compactRupees(v)} />
          <Tooltip
            cursor={{ fill: "var(--muted)", fillOpacity: 0.4 }}
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const total = payload.reduce((a, p) => a + Number(p.value ?? 0), 0);
              return (
                <div className="rounded-md border border-border/60 bg-popover px-3 py-2 text-xs shadow-md">
                  <p className="mb-1 font-medium text-foreground">{label}</p>
                  {payload.map((p) => (
                    <p key={String(p.dataKey)} className="flex items-center justify-between gap-4 text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <span className="inline-block size-2 rounded-[3px]" style={{ background: p.color }} />
                        {p.name}
                      </span>
                      <span className="tabular-nums text-foreground">{formatRupees(Number(p.value ?? 0))}</span>
                    </p>
                  ))}
                  {payload.length > 1 && (
                    <p className="mt-1 flex justify-between gap-4 border-t border-border/50 pt-1 text-foreground">
                      <span>Total</span>
                      <span className="tabular-nums">{formatRupees(total)}</span>
                    </p>
                  )}
                </div>
              );
            }}
          />
          {series.map((s, i) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} stackId="a" fill={s.color} stroke="var(--card)" strokeWidth={1} radius={i === series.length - 1 ? [4, 4, 0, 0] : 0} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
