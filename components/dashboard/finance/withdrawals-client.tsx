"use client";

import * as React from "react";
import Link from "next/link";
import { Banknote, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyTableRow, PageHeader, SearchBox, StatusTabs } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { StatTile } from "@/components/dashboard/stat-tile";
import type { WithdrawalRow, WithdrawalStatus } from "@/lib/finance-types";
import { WITHDRAWAL_STATUS, formatDate, formatRupees } from "./finance-ui";

type Tab = "ALL" | WithdrawalStatus;

/**
 * Withdrawals: money a vendor has asked to take out. This is the screen to work from: approve, pay from the bank,
 * then record the bank reference. It only shows requests, never earnings.
 */
export function WithdrawalsClient({ withdrawals, loadFailed }: { withdrawals: WithdrawalRow[]; loadFailed: boolean }) {
  const [tab, setTab] = React.useState<Tab>(withdrawals.some((x) => x.status === "REQUESTED") ? "REQUESTED" : "ALL");
  const [search, setSearch] = React.useState("");
  const term = search.trim().toLowerCase();

  const count = (s: Tab) => (s === "ALL" ? withdrawals.length : withdrawals.filter((x) => x.status === s).length);
  const sum = (s: WithdrawalStatus) => withdrawals.filter((x) => x.status === s).reduce((a, x) => a + x.netPaise, 0);
  const rows = withdrawals.filter((x) => (tab === "ALL" || x.status === tab) && (!term || x.vendorName.toLowerCase().includes(term) || x.withdrawalNumber.toLowerCase().includes(term) || (x.paymentReference ?? "").toLowerCase().includes(term)));

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Withdrawals"
        subtitle="What vendors have asked to take out. Approve it, pay it from the bank, then record the bank reference. Earnings and settlements are on the other tabs."
        actions={<SearchBox value={search} onChange={setSearch} placeholder="Search vendor, number or bank reference..." className="w-72" />}
      />
      {loadFailed && <p className="rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">Could not load everything. Try again.</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Needs approval" value={String(count("REQUESTED"))} note={formatRupees(sum("REQUESTED"))} info="Withdrawals vendors have asked for. Nothing is paid until you approve and pay them." />
        <StatTile label="Ready to pay" value={formatRupees(sum("APPROVED"))} note={`${count("APPROVED")} withdrawal${count("APPROVED") === 1 ? "" : "s"}`} info="Approved. Pay each one from the bank, then record the bank reference." />
        <StatTile label="Paid out" value={formatRupees(sum("PAID"))} note={`${count("PAID")} withdrawal${count("PAID") === 1 ? "" : "s"}`} info="Paid from the bank and recorded, all time." />
        <StatTile label="Bank rejected" value={String(count("FAILED"))} note={count("FAILED") ? formatRupees(sum("FAILED")) : undefined} info="Approved, but the bank did not pay. The money is withdrawable again." />
      </div>

      <StatusTabs<Tab>
        label="Withdrawal status"
        active={tab}
        onChange={setTab}
        tabs={[
          { value: "ALL", label: "All", count: count("ALL") },
          { value: "REQUESTED", label: "Needs approval", count: count("REQUESTED") },
          { value: "APPROVED", label: "Ready to pay", count: count("APPROVED") },
          { value: "PAID", label: "Paid", count: count("PAID") },
          { value: "FAILED", label: "Bank rejected", count: count("FAILED") },
          { value: "REJECTED", label: "Rejected", count: count("REJECTED") },
          { value: "CANCELLED", label: "Taken back", count: count("CANCELLED") },
        ]}
      />

      <div className={`${SURFACE} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>Withdrawal</th>
                <th className={TH}>Vendor</th>
                <th className={`${TH} text-right`}>Amount</th>
                <th className={TH}>Asked on</th>
                <th className={TH}>Status</th>
                <th className={TH}>Paid on</th>
                <th className={TH}>How</th>
                <th className={TH}>Bank reference</th>
                <th className={TH} aria-label="Open" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {rows.length === 0 ? (
                <EmptyTableRow colSpan={9} icon={Banknote} title={term || tab !== "ALL" ? "No matching withdrawals" : "No withdrawals yet"} hint={term || tab !== "ALL" ? "Try another filter." : "They appear here when a vendor asks to take their money out."} />
              ) : (
                rows.map((x) => {
                  const badge = WITHDRAWAL_STATUS[x.status];
                  return (
                    <tr key={x.id} className="group hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Link href={`/dashboard/finance/payouts/withdrawals/${x.id}`} className="font-mono font-medium text-foreground group-hover:underline">
                          {x.withdrawalNumber}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{x.statementCount} settlement{x.statementCount === 1 ? "" : "s"}</p>
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground">
                        <Link href={`/dashboard/finance/vendors/${x.vendorAccountId}`} className="hover:underline">
                          {x.vendorName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">{formatRupees(x.netPaise)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(x.requestedAt)}</td>
                      <td className="px-4 py-3">
                        <Badge variant={badge.variant} className="px-1.5 py-0 text-[10px]" title={x.closeReason ?? undefined}>
                          {badge.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(x.paidAt)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{x.paymentMode ?? "-"}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">{x.paymentReference ?? "-"}</td>
                      <td className="px-3 py-3 text-right">
                        <Link href={`/dashboard/finance/payouts/withdrawals/${x.id}`} aria-label={`Open ${x.withdrawalNumber}`} className="text-muted-foreground group-hover:text-foreground">
                          <ChevronRight className="size-4" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
