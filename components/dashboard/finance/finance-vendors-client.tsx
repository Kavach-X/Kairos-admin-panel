"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyTableRow, PageHeader, SearchBox, StatusTabs } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { StatTile } from "@/components/dashboard/stat-tile";
import type { VendorFinanceRow } from "@/lib/finance-types";
import { dealLine, formatDate, formatRupees } from "./finance-ui";

type Tab = "ALL" | "RUNNING" | "WAITING" | "ENDED" | "NONE";

const DEAL_BADGE = {
  RUNNING: { label: "Deal running", variant: "success" },
  WAITING: { label: "Starts soon", variant: "info" },
  ENDED: { label: "Deal ended", variant: "secondary" },
  NONE: { label: "No deal", variant: "outline" },
} as const;

/** Every vendor with its deal and earnings, so you can see who is earning and who has no deal without opening each one. */
export function FinanceVendorsClient({ vendors }: { vendors: VendorFinanceRow[] }) {
  const [tab, setTab] = React.useState<Tab>("ALL");
  const [search, setSearch] = React.useState("");
  const term = search.trim().toLowerCase();
  const count = (s: Tab) => (s === "ALL" ? vendors.length : vendors.filter((v) => v.deal.status === s).length);
  const rows = vendors
    .filter((v) => (tab === "ALL" || v.deal.status === tab) && (!term || v.companyName.toLowerCase().includes(term) || (v.vendorCode ?? "").toLowerCase().includes(term)))
    .sort((a, b) => b.earnings.totalEarnedPaise - a.earnings.totalEarnedPaise || a.companyName.localeCompare(b.companyName));
  const total = vendors.reduce((a, v) => a + v.earnings.totalEarnedPaise, 0);
  const payable = vendors.reduce((a, v) => a + v.earnings.payablePaise, 0);
  const converted = vendors.reduce((a, v) => a + v.referrals.successful, 0);
  const referred = vendors.reduce((a, v) => a + v.referrals.successful + v.referrals.pending + v.referrals.expired, 0);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Vendors"
        subtitle="Who is earning, who has a deal, and how their referrals are doing. Open a vendor to see where their money is, give or change a deal, and check their bank account. Amounts here are before tax."
        actions={<SearchBox value={search} onChange={setSearch} placeholder="Search vendor or code..." className="w-64" />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Vendors" value={String(vendors.length)} note={`${count("RUNNING")} with a running deal`} />
        <StatTile label="Total earned" value={formatRupees(total)} info="Commission and bonus earned by all vendors, before any tax deduction." />
        <StatTile label="Awaiting settlement" value={formatRupees(payable)} info="Past the hold period and not in a settlement statement yet, before tax. It is settled on the 1st of the month." />
        <StatTile label="Referrals converted" value={referred ? `${Math.round((converted / referred) * 100)}%` : "-"} note={`${converted} of ${referred}`} info="Referred customers who paid for a subscription in time." />
      </div>

      <StatusTabs<Tab>
        label="Deal status"
        active={tab}
        onChange={setTab}
        tabs={[
          { value: "ALL", label: "All", count: count("ALL") },
          { value: "RUNNING", label: "Deal running", count: count("RUNNING") },
          { value: "WAITING", label: "Starts soon", count: count("WAITING") },
          { value: "ENDED", label: "Deal ended", count: count("ENDED") },
          { value: "NONE", label: "No deal", count: count("NONE") },
        ]}
      />

      <div className={`${SURFACE} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>Vendor</th>
                <th className={TH}>Deal</th>
                <th className={`${TH} text-right`}>Earned</th>
                <th className={`${TH} text-right`}>On hold</th>
                <th className={`${TH} text-right`}>To settle</th>
                <th className={TH}>Referrals</th>
                <th className={`${TH} text-right`}>Sales</th>
                <th className={TH} aria-label="Open" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {rows.length === 0 ? (
                <EmptyTableRow colSpan={8} icon={Store} title={term || tab !== "ALL" ? "No matching vendors" : "No vendors yet"} hint={term || tab !== "ALL" ? "Try another filter." : "Vendors appear here after they apply."} />
              ) : (
                rows.map((v) => {
                  const badge = DEAL_BADGE[v.deal.status];
                  const refTotal = v.referrals.successful + v.referrals.pending + v.referrals.expired;
                  return (
                    <tr key={v.vendorAccountId} className="group hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Link href={`/dashboard/finance/vendors/${v.vendorAccountId}`} className="font-medium text-foreground group-hover:underline">
                          {v.companyName}
                        </Link>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          {v.vendorCode && <span className="font-mono">{v.vendorCode}</span>}
                          {v.terms.currentVersion && (
                            <Badge variant={v.terms.accepted ? "success" : "warning"} className="px-1.5 py-0 text-[10px]" title={v.terms.accepted ? `Accepted version ${v.terms.currentVersion} on ${formatDate(v.terms.acceptedAt)}` : `Has not accepted version ${v.terms.currentVersion}. A new deal cannot be approved until they do.`}>
                              {v.terms.accepted ? `Terms v${v.terms.currentVersion} accepted` : "Terms not accepted"}
                            </Badge>
                          )}
                          {!v.eligible && (
                            <Badge variant={v.verificationStatus === "REJECTED" ? "destructive" : "warning"} className="px-1.5 py-0 text-[10px]">
                              {v.verificationStatus === "VERIFIED" ? "Account not active" : v.verificationStatus === "REJECTED" ? "Rejected" : "Not verified yet"}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={badge.variant} className="px-1.5 py-0 text-[10px]">
                          {badge.label}
                        </Badge>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {v.deal.status === "NONE" ? "Earns nothing new" : dealLine(v.deal)}
                          {v.deal.status === "ENDED" && v.deal.endsAt ? ` · ended ${formatDate(v.deal.endsAt)}` : ""}
                          {v.deal.status === "WAITING" && v.deal.startsAt ? ` · from ${formatDate(v.deal.startsAt)}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-foreground">{formatRupees(v.earnings.totalEarnedPaise)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{formatRupees(v.earnings.onHoldPaise)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-foreground">{formatRupees(v.earnings.payablePaise)}</td>
                      <td className="px-4 py-3">
                        {refTotal === 0 ? (
                          <span className="text-muted-foreground">-</span>
                        ) : (
                          <div className="w-28">
                            <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
                              <span style={{ width: `${(v.referrals.successful / refTotal) * 100}%`, background: "var(--viz-dismissed)" }} />
                              <span style={{ width: `${(v.referrals.pending / refTotal) * 100}%`, background: "var(--viz-pending)" }} />
                              <span style={{ width: `${(v.referrals.expired / refTotal) * 100}%`, background: "var(--viz-false-alarm)" }} />
                            </div>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {v.referrals.successful} converted · {v.referrals.pending} pending · {v.referrals.expired} expired
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{v.sales}</td>
                      <td className="px-3 py-3 text-right">
                        <Link href={`/dashboard/finance/vendors/${v.vendorAccountId}`} aria-label={`Open ${v.companyName}`} className="text-muted-foreground group-hover:text-foreground">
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
