"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, CheckCircle2, ChevronRight, Hourglass, Send, Wallet } from "@/components/icons";
import type { VendorBalance } from "@/lib/finance-types";
import { BLOCKED_TEXT, formatDate, formatRupees } from "./finance-ui";

interface Stage {
  key: string;
  label: string;
  paise: number;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
  lines: string[];
}

/**
 * One strip that answers "where is this vendor's money?". It follows the money from left to right, in the order it moves:
 * on hold, awaiting settlement (both before tax), then withdrawable, in a withdrawal and paid out (all after GST and TDS).
 * The two halves are labelled because the amounts on each side are not comparable: tax is taken at settlement.
 */
export function VendorMoneyFlow({ balance }: { balance: VendorBalance | null }) {
  if (!balance) return <p className="rounded-lg border border-border/80 bg-card p-4 text-xs text-muted-foreground">Could not load this vendor&apos;s balance. Refresh to try again.</p>;
  const b = balance;

  const stages: Stage[] = [
    {
      key: "hold",
      label: "On hold",
      paise: b.pendingPaise,
      icon: Hourglass,
      tone: "text-amber-600",
      lines: [b.pendingPaise > 0 ? "Earned, waiting out the hold days" : "Nothing waiting", b.pendingNextReleaseAt ? `Next release ${formatDate(b.pendingNextReleaseAt)}` : ""],
    },
    {
      key: "awaiting",
      label: "Awaiting settlement",
      paise: b.awaitingSettlementPaise,
      icon: CalendarClock,
      tone: "text-sky-600",
      lines: [
        `Settles ${formatDate(b.nextSettlementAt)}`,
        b.awaitingSettlementEstimatedNetPaise !== null && b.awaitingSettlementPaise > 0 ? `About ${formatRupees(b.awaitingSettlementEstimatedNetPaise)} after tax` : "",
      ],
    },
    {
      key: "withdrawable",
      label: "Withdrawable",
      paise: b.withdrawablePaise,
      icon: Wallet,
      tone: "text-emerald-600",
      lines: [b.canWithdraw ? "The vendor can ask for this now" : b.blockedBy ? `Cannot withdraw: ${BLOCKED_TEXT[b.blockedBy] ?? b.blockedBy}` : "Settled, not yet asked for"],
    },
    {
      key: "inflight",
      label: "In a withdrawal",
      paise: b.beingPaidPaise,
      icon: Send,
      tone: "text-violet-600",
      lines: [b.openWithdrawal ? `${b.openWithdrawal.withdrawalNumber} · ${b.openWithdrawal.status === "REQUESTED" ? "needs your approval" : "approved, ready to pay"}` : "Asked for, not paid yet"],
    },
    {
      key: "paid",
      label: "Paid out",
      paise: b.paidOutPaise,
      icon: CheckCircle2,
      tone: "text-foreground",
      lines: ["Sent to the vendor's bank"],
    },
  ];

  return (
    <section aria-label="Where this vendor's money is" className="rounded-lg border border-border/80 bg-card">
      <div className="grid grid-cols-5 gap-px px-4 pt-3 text-[12px] font-medium uppercase tracking-wide text-muted-foreground max-lg:hidden">
        <div className="col-span-2 flex items-center gap-2">
          Before tax <span className="h-px flex-1 bg-border/70" />
        </div>
        <div className="col-span-3 flex items-center gap-2 pl-4">
          After GST and TDS (net) <span className="h-px flex-1 bg-border/70" />
        </div>
      </div>

      <ol className="grid gap-px p-2 sm:grid-cols-2 lg:grid-cols-5 lg:p-3">
        {stages.map((s, i) => {
          const Icon = s.icon;
          const empty = s.paise === 0;
          return (
            <li key={s.key} className="relative flex flex-col gap-1 rounded-md p-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Icon className={`size-3.5 ${empty ? "" : s.tone}`} />
                {s.label}
              </div>
              <div className={`text-xl font-semibold tabular-nums tracking-tight ${empty ? "text-muted-foreground/60" : "text-foreground"}`}>{formatRupees(s.paise)}</div>
              {s.lines.filter(Boolean).map((l) => (
                <p key={l} className="text-[12px] leading-snug text-muted-foreground">
                  {l}
                </p>
              ))}
              {i < stages.length - 1 && <ChevronRight aria-hidden className="absolute -right-2 top-1/2 z-10 size-4 -translate-y-1/2 rounded-full bg-card text-muted-foreground/60 max-lg:hidden" />}
            </li>
          );
        })}
      </ol>

      <NextStep b={b} />
    </section>
  );
}

/** The one thing the admin should do next, if there is one. */
function NextStep({ b }: { b: VendorBalance }) {
  let text: React.ReactNode = null;
  if (b.openWithdrawal?.status === "REQUESTED") {
    text = (
      <>
        <strong className="font-medium text-foreground">{b.openWithdrawal.withdrawalNumber}</strong> for {formatRupees(b.openWithdrawal.netPaise)} needs your approval.
      </>
    );
  } else if (b.openWithdrawal?.status === "APPROVED") {
    text = (
      <>
        <strong className="font-medium text-foreground">{b.openWithdrawal.withdrawalNumber}</strong> is approved. Pay {formatRupees(b.openWithdrawal.netPaise)} from the bank, then record the bank reference.
      </>
    );
  } else if (b.awaitingSettlementPaise > 0) {
    text = <>{formatRupees(b.awaitingSettlementPaise)} is released and settles on {formatDate(b.nextSettlementAt)}. Use Settle now to do it earlier.</>;
  } else if (b.bankAccount === "PENDING_VERIFICATION") {
    text = <>The vendor&apos;s bank account is not checked yet. Check it under Bank and tax before any withdrawal can be approved.</>;
  }
  if (!text) return null;
  const href = b.openWithdrawal ? `/dashboard/finance/payouts/withdrawals/${b.openWithdrawal.id}` : null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border/50 bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
      <p>{text}</p>
      {href && (
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground hover:underline">
          Open
          <ArrowRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}
