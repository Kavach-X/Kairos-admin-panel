"use client";

import * as React from "react";
import { AlertCircle } from "@/components/icons";
import { formatDate, formatDateTime, formatRupees } from "@/components/dashboard/billing/billing-format";

export { formatDate, formatDateTime, formatRupees };

/** Shared small pieces of the finance screens. */

export const SELECT_CLASS =
  "h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:opacity-50";
export const TEXTAREA_CLASS =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-xs shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:opacity-50";

export function Field({ label, hint, children }: { label: React.ReactNode; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium text-foreground">{label}</label>
      {children}
      {hint && <p className="text-[12px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function SectionCard({ title, subtitle, children, actions }: { title: string; subtitle?: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border/80 bg-card">
      <div className="flex flex-col gap-1 border-b border-border/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

/** 1000 -> "10%", 50 -> "0.5%". */
export const percentFromBps = (bps: number) => `${(bps / 100).toFixed(2).replace(/\.?0+$/, "")}%`;

/** "2026-12-09" for a date input from an ISO string (IST day). */
export const inputDate = (iso: string | null | undefined) =>
  iso ? new Date(new Date(iso).getTime() + 330 * 60 * 1000).toISOString().slice(0, 10) : "";

/** A date input value (a day in IST) back to the instant that day starts. */
export const startOfIstDay = (day: string) => new Date(`${day}T00:00:00+05:30`).toISOString();

export function describeBonus(bonus: { type: "FLAT" | "PERCENT"; value: number | null } | null) {
  if (!bonus || !bonus.value) return "No bonus";
  return bonus.type === "FLAT" ? `${formatRupees(bonus.value)} per successful referral` : `${percentFromBps(bonus.value)} of the first payment, per successful referral`;
}

/** ₹1.9L / ₹2.3Cr style, for chart axes and tight tiles. */
export const compactRupees = (paise: number) => `₹${new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(paise / 100)}`;

/** "2026-12" to "Dec" (and "Dec 26" when asked). */
export const monthLabel = (key: string, withYear = false) =>
  new Intl.DateTimeFormat("en-IN", { month: "short", ...(withYear ? { year: "2-digit" } : {}), timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));

/** One-line description of a deal, e.g. "10% lifetime · ₹51 bonus". */
export function dealLine(d: { rateBps: number | null; commissionType: "LIFETIME" | "FIRST_N_MONTHS" | null; commissionMonths: number | null; bonus: { type: "FLAT" | "PERCENT"; value: number | null } | null }) {
  if (d.rateBps === null || !d.commissionType) return "No deal";
  const base = `${percentFromBps(d.rateBps)} ${d.commissionType === "LIFETIME" ? "lifetime" : `for ${d.commissionMonths} months`}`;
  if (!d.bonus || !d.bonus.value) return base;
  return `${base} · ${d.bonus.type === "FLAT" ? formatRupees(d.bonus.value) : percentFromBps(d.bonus.value)} bonus`;
}

/** How a settlement statement's status reads and looks. */
export const PAYOUT_STATUS = {
  SETTLED: { label: "Settled", variant: "info" },
  PAID: { label: "Paid", variant: "success" },
  CANCELLED: { label: "Cancelled", variant: "secondary" },
} as const;

/** How a withdrawal's status reads and looks. */
export const WITHDRAWAL_STATUS = {
  REQUESTED: { label: "Needs approval", variant: "warning" },
  APPROVED: { label: "Ready to pay", variant: "info" },
  PAID: { label: "Paid", variant: "success" },
  FAILED: { label: "Bank rejected", variant: "destructive" },
  REJECTED: { label: "Rejected", variant: "secondary" },
  CANCELLED: { label: "Taken back", variant: "secondary" },
} as const;

/** Why a TDS amount is what it is, in plain words. */
export const TDS_BASIS_TEXT = {
  STANDARD: "Standard rate",
  BELOW_THRESHOLD: "No TDS: the vendor's total for the year is still under the yearly limit",
  LOWER_CERTIFICATE: "Lower rate from the vendor's lower-deduction certificate",
  NO_PAN: "Higher rate: no valid PAN",
} as const;

/** Why the vendor's Withdraw button is off, in plain words. */
export const BLOCKED_TEXT: Record<string, string> = {
  WITHDRAWAL_IN_PROGRESS: "A withdrawal is already open",
  NOTHING_WITHDRAWABLE: "Nothing is withdrawable yet",
  MINIMUM_NOT_SET: "The minimum withdrawal is not set in Finance settings",
  BELOW_MINIMUM: "Under the minimum withdrawal",
  NO_BANK_ACCOUNT: "No bank account added",
  BANK_ACCOUNT_NOT_CHECKED: "Bank account not checked yet",
};
