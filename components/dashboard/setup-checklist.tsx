"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, ChevronRight, Circle } from "@/components/icons";

export interface SetupStep {
  label: string;
  done: boolean;
  /** One line on why it matters or who does it. */
  hint: string;
  /** Where to do it (a link) or what to do (a button). Shown only while the step is open. */
  action?: { label: string; href?: string; onClick?: () => void };
}

/**
 * "What is left before this account works fully", in order. Turns a page of tabs into a flow: the first open step is
 * highlighted with its action. When everything is done it shrinks to one line, so it never gets in the way.
 */
export function SetupChecklist({ title, steps }: { title: string; steps: SetupStep[] }) {
  const done = steps.filter((s) => s.done).length;
  const next = steps.findIndex((s) => !s.done);
  if (next === -1) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-xs">
        <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span className="font-medium text-foreground">{title}: all set.</span>
        <span className="text-muted-foreground">{steps.map((s) => s.label).join(" · ")}</span>
      </div>
    );
  }
  return (
    <section className="rounded-lg border border-border/80 bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border/40 px-4 py-2.5">
        <h2 className="text-xs font-semibold text-foreground">{title}</h2>
        <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
          {done} of {steps.length} done
          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${(done / steps.length) * 100}%` }} />
          </span>
        </div>
      </div>
      <ol className="grid divide-y divide-border/40 sm:grid-cols-2 sm:divide-y-0 lg:grid-flow-col lg:grid-cols-none lg:auto-cols-fr">
        {steps.map((s, i) => {
          const current = i === next;
          return (
            <li key={s.label} className={`flex gap-2.5 px-4 py-3 ${current ? "bg-amber-500/5" : ""}`}>
              {s.done ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" /> : <Circle className={`mt-0.5 size-4 shrink-0 ${current ? "text-amber-600" : "text-muted-foreground/40"}`} />}
              <div className="min-w-0">
                <p className={`text-xs font-medium ${s.done ? "text-muted-foreground line-through decoration-muted-foreground/40" : "text-foreground"}`}>
                  {i + 1}. {s.label}
                </p>
                {!s.done && <p className="mt-0.5 text-[12px] text-muted-foreground">{s.hint}</p>}
                {!s.done && s.action && current && (
                  s.action.href ? (
                    <Link href={s.action.href} className="mt-1.5 inline-flex items-center gap-0.5 text-[12px] font-medium text-primary hover:underline">
                      {s.action.label}
                      <ChevronRight className="size-3" />
                    </Link>
                  ) : (
                    <button type="button" onClick={s.action.onClick} className="mt-1.5 inline-flex items-center gap-0.5 text-[12px] font-medium text-primary hover:underline">
                      {s.action.label}
                      <ChevronRight className="size-3" />
                    </button>
                  )
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
