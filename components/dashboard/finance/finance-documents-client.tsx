"use client";

import * as React from "react";
import { Receipt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyTableRow, PageHeader, SearchBox, StatusTabs } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { StatTile } from "@/components/dashboard/stat-tile";
import type { InvoiceRow } from "@/lib/finance-types";
import { formatDate, formatRupees } from "./finance-ui";
import { InvoicePreviewDialog, type InvoiceRef } from "./invoice-preview-dialog";

type Open = InvoiceRef | null;
type Range = "THIS_MONTH" | "LAST_MONTH" | "LAST_3" | "ALL";

/** "2026-12" for an instant, in IST. */
const monthKey = (d: Date) => new Date(d.getTime() + 330 * 60 * 1000).toISOString().slice(0, 7);
const shiftMonth = (key: string, by: number) => {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

export function FinanceDocumentsClient({ invoices }: { invoices: InvoiceRow[] }) {
  const [search, setSearch] = React.useState("");
  const [range, setRange] = React.useState<Range>("ALL");
  const [open, setOpen] = React.useState<Open>(null);
  const term = search.trim().toLowerCase();

  const thisMonth = monthKey(new Date());
  const inRange = (r: InvoiceRow) => {
    const k = monthKey(new Date(r.issuedAt));
    if (range === "THIS_MONTH") return k === thisMonth;
    if (range === "LAST_MONTH") return k === shiftMonth(thisMonth, -1);
    if (range === "LAST_3") return k >= shiftMonth(thisMonth, -2) && k <= thisMonth;
    return true;
  };
  const countIn = (rg: Range) => invoices.filter((r) => {
    const k = monthKey(new Date(r.issuedAt));
    return rg === "THIS_MONTH" ? k === thisMonth : rg === "LAST_MONTH" ? k === shiftMonth(thisMonth, -1) : rg === "LAST_3" ? k >= shiftMonth(thisMonth, -2) && k <= thisMonth : true;
  }).length;
  const rows = invoices.filter((r) => inRange(r) && (!term || r.invoiceNumber.toLowerCase().includes(term) || r.customerName.toLowerCase().includes(term)));
  const sum = (f: (r: InvoiceRow) => number) => rows.reduce((a, r) => a + f(r), 0);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Customer invoices"
        subtitle="The GST tax invoices we issue to customers, one per captured payment (latest 100). Click one to preview and print it. Invoices for vendor commission are under Settlements."
        actions={<SearchBox value={search} onChange={setSearch} placeholder="Search number or customer..." className="w-64" />}
      />

      <StatusTabs<Range>
        label="Period"
        active={range}
        onChange={setRange}
        tabs={[
          { value: "ALL", label: "All", count: countIn("ALL") },
          { value: "THIS_MONTH", label: "This month", count: countIn("THIS_MONTH") },
          { value: "LAST_MONTH", label: "Last month", count: countIn("LAST_MONTH") },
          { value: "LAST_3", label: "Last 3 months", count: countIn("LAST_3") },
        ]}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Invoices shown" value={String(rows.length)} />
        <StatTile label="Price (taxable)" value={formatRupees(sum((r) => r.taxablePaise))} />
        <StatTile label="GST" value={formatRupees(sum((r) => r.taxPaise))} note={`${rows.filter((r) => r.gstType === "IGST").length} IGST · ${rows.filter((r) => r.gstType === "CGST_SGST").length} CGST+SGST`} />
        <StatTile label="Total" value={formatRupees(sum((r) => r.totalPaise))} note="with GST" />
      </div>

      <div className={`${SURFACE} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>Invoice</th>
                <th className={TH}>Customer</th>
                <th className={TH}>Date</th>
                <th className={TH}>Tax</th>
                <th className={`${TH} text-right`}>Price</th>
                <th className={`${TH} text-right`}>GST</th>
                <th className={`${TH} text-right`}>Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {rows.length === 0 ? (
                <EmptyTableRow colSpan={7} icon={Receipt} title={term || range !== "ALL" ? "No matching invoices" : "No invoices yet"} hint={term || range !== "ALL" ? "Try another period or search." : "Invoices appear after a customer's subscription payment, once invoicing is set up."} />
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="cursor-pointer hover:bg-muted/30" onClick={() => setOpen({ id: r.id, number: r.invoiceNumber })}>
                    <td className="px-4 py-3 font-mono">{r.invoiceNumber}</td>
                    <td className="px-4 py-3 font-medium text-foreground">{r.customerName}</td>
                    <td className="px-4 py-3 text-muted-foreground">{formatDate(r.issuedAt)}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-normal">
                        {r.gstType === "IGST" ? "IGST" : "CGST + SGST"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatRupees(r.taxablePaise)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatRupees(r.taxPaise)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatRupees(r.totalPaise)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <InvoicePreviewDialog open={open} onClose={() => setOpen(null)} />
    </div>
  );
}
