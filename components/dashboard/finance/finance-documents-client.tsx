"use client";

import * as React from "react";
import { Loader2, Printer, Receipt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyTableRow, PageHeader, SearchBox, StatusTabs } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { StatTile } from "@/components/dashboard/stat-tile";
import { getInvoiceHtmlAction } from "@/lib/actions/finance.actions";
import type { InvoiceRow } from "@/lib/finance-types";
import { ErrorBox, formatDate, formatRupees } from "./finance-ui";

type Open = { id: string; number: string } | null;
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
      <InvoiceDialog open={open} onClose={() => setOpen(null)} />
    </div>
  );
}

/** The printable page the backend builds, shown as it will print. The text is escaped by the backend. */
function InvoiceDialog({ open, onClose }: { open: Open; onClose: () => void }) {
  return (
    <Dialog open={open !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl">
        {/* keyed by the invoice, so opening another one starts clean */}
        {open && <InvoiceBody key={open.id} doc={open} />}
      </DialogContent>
    </Dialog>
  );
}

function InvoiceBody({ doc }: { doc: NonNullable<Open> }) {
  const [html, setHtml] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const frame = React.useRef<HTMLIFrameElement>(null);

  React.useEffect(() => {
    let cancelled = false;
    getInvoiceHtmlAction(doc.id).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) setHtml(res.data);
      else setError(res.error || "Could not load the invoice");
    });
    return () => {
      cancelled = true;
    };
  }, [doc]);

  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-mono text-sm">{doc.number}</DialogTitle>
        <DialogDescription>Tax invoice as the customer receives it.</DialogDescription>
      </DialogHeader>
      <ErrorBox message={error} />
      {!html && !error && (
        <div className="flex h-64 items-center justify-center text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
        </div>
      )}
      {html && (
        <>
          <iframe ref={frame} title={doc.number} srcDoc={html} sandbox="allow-same-origin allow-modals" className="h-[28rem] w-full rounded-md border border-border/50 bg-white" />
          <div className="flex justify-end">
            <Button size="sm" variant="outline" onClick={() => frame.current?.contentWindow?.print()} className="h-8 gap-1.5 text-xs font-normal">
              <Printer className="size-3.5" />
              Print or save as PDF
            </Button>
          </div>
        </>
      )}
    </>
  );
}
