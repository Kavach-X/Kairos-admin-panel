"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FilePlus2, Receipt } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyTableRow, PageHeader, SearchBox, StatusTabs, ListToolbar } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { StatTile, StatGroup } from "@/components/dashboard/stat-tile";
import type { ManualInvoiceRow, ManualInvoiceStatus, ManualInvoiceType } from "@/lib/finance-types";
import { formatDate, formatRupees } from "./finance-ui";
import { InvoicePreviewDialog, type InvoiceRef } from "./invoice-preview-dialog";
import { ManualInvoiceActions } from "./manual-invoice-actions";
import { ManualInvoiceDialog } from "./manual-invoice-dialog";
import { useMyAccess } from "@/components/dashboard/access-context";

type Tab = "ALL" | ManualInvoiceStatus;
const TYPE_LABEL: Record<ManualInvoiceType, string> = { HARDWARE_SALE: "Hardware sale", SECURITY_DEPOSIT: "Security deposit", SERVICE: "Service", OTHER: "Other" };
const STATUS: Record<ManualInvoiceStatus, { label: string; variant: "success" | "warning" | "secondary" | "destructive" }> = {
  DRAFT: { label: "Draft", variant: "secondary" },
  ISSUED: { label: "Unpaid", variant: "warning" },
  PAID: { label: "Paid", variant: "success" },
  CANCELLED: { label: "Cancelled", variant: "destructive" },
};

/** Every one-time invoice (a device sold once, a security deposit, a service), for customers and vendors. */
export function ManualInvoicesClient({ invoices, loadFailed }: { invoices: ManualInvoiceRow[]; loadFailed: boolean }) {
  const router = useRouter();
  const me = useMyAccess();
  const [tab, setTab] = React.useState<Tab>("ALL");
  const [search, setSearch] = React.useState("");
  const params = useSearchParams();
  const pathname = usePathname();
  const [creatingByClick, setCreating] = React.useState(false);
  // Arriving (or re-arriving from Ctrl+K while already here) with ?new=1 opens the form, without an effect
  const creating = creatingByClick || params.get("new") === "1";
  const [doc, setDoc] = React.useState<InvoiceRef | null>(null);
  const [copyId, setCopyId] = React.useState<string | null>(null);
  const term = search.trim().toLowerCase();

  const count = (s: Tab) => (s === "ALL" ? invoices.length : invoices.filter((i) => i.status === s).length);
  const rows = invoices.filter((i) => (tab === "ALL" || i.status === tab) && (!term || (i.invoiceNumber ?? "").toLowerCase().includes(term) || i.buyer.name.toLowerCase().includes(term) || i.purpose.toLowerCase().includes(term)));
  const live = invoices.filter((i) => i.status === "ISSUED" || i.status === "PAID");
  const unpaid = invoices.filter((i) => i.status === "ISSUED");

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Manual invoices" count={invoices.length}
        subtitle="One-time invoices: device sales, deposits and services."
        actions={
          <>
            {me.can("MANUAL_INVOICE_CREATE") && (
              <Button size="sm" onClick={() => setCreating(true)} className="h-9 gap-1.5 text-xs font-normal">
                <FilePlus2 className="size-3.5" />
                Create invoice
              </Button>
            )}
          </>
        }
      />
      {loadFailed && <p className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">Could not load the invoices. Refresh to try again.</p>}

      <StatGroup>
        <StatTile label="Invoices" value={String(live.length)} note="issued, not cancelled" />
        <StatTile label="Invoiced (with GST)" value={formatRupees(live.reduce((a, i) => a + i.totalPaise, 0))} />
        <StatTile label="GST in them" value={formatRupees(live.reduce((a, i) => a + i.taxPaise, 0))} />
        <StatTile label="Still unpaid" value={formatRupees(unpaid.reduce((a, i) => a + i.totalPaise, 0))} note={`${unpaid.length} invoice${unpaid.length === 1 ? "" : "s"}`} />
      </StatGroup>

      <div className={`${SURFACE} overflow-hidden`}>
        <ListToolbar tabs={<StatusTabs<Tab>
        label="Status"
        active={tab}
        onChange={setTab}
        tabs={[
          { value: "ALL", label: "All", count: count("ALL") },
          { value: "ISSUED", label: "Unpaid", count: count("ISSUED") },
          { value: "PAID", label: "Paid", count: count("PAID") },
          { value: "DRAFT", label: "Drafts", count: count("DRAFT") },
          { value: "CANCELLED", label: "Cancelled", count: count("CANCELLED") },
        ]}
      />}>
          <SearchBox value={search} onChange={setSearch} placeholder="Search number, name or reason..." />
        </ListToolbar>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>Invoice</th>
                <th className={TH}>For</th>
                <th className={TH}>What</th>
                <th className={TH}>Date</th>
                <th className={`${TH} text-right`}>Total</th>
                <th className={TH}>Status</th>
                <th className={TH} />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {rows.length === 0 ? (
                <EmptyTableRow colSpan={7} icon={Receipt} title={term || tab !== "ALL" ? "No matching invoices" : "No manual invoices yet"} hint={term || tab !== "ALL" ? "Try another status or search." : "Use Create invoice for a device sold once, a security deposit or a service."} />
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="cursor-pointer hover:bg-muted/30" onClick={() => setDoc({ id: r.id, number: r.invoiceNumber ?? "Draft", manual: true })}>
                    <td className="px-4 py-3 font-mono">{r.invoiceNumber ?? "Draft"}</td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-foreground">{r.buyer.name}</span>
                      <span className="block text-[12px] text-muted-foreground">{r.buyer.accountType === "VENDOR" ? "Vendor" : r.buyer.accountType === "CUSTOMER" ? "Customer" : "No account"}</span>
                    </td>
                    <td className="px-4 py-3">
                      {r.type === "OTHER" && r.typeLabel ? r.typeLabel : TYPE_LABEL[r.type]}
                      <span className="block max-w-xs truncate text-[12px] text-muted-foreground">{r.purpose}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDate(r.issueDate ?? r.createdAt)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatRupees(r.totalPaise)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={STATUS[r.status].variant} className="px-1.5 py-0 text-[11px]">
                        {STATUS[r.status].label}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {r.status !== "DRAFT" && me.can("MANUAL_INVOICE_CREATE") && (
                        <Button size="sm" variant="ghost" className="mr-1 h-7 px-2 text-[12px] font-normal" onClick={(e) => { e.stopPropagation(); setCopyId(r.id); }}>
                          Copy to new
                        </Button>
                      )}
                      <ManualInvoiceActions id={r.id} number={r.invoiceNumber} status={r.status} onChanged={() => router.refresh()} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {invoices.length >= 200 && <p className="text-[12px] text-muted-foreground">Showing the latest 200.</p>}
      {creating && <ManualInvoiceDialog onClose={() => { setCreating(false); if (params.get("new")) router.replace(pathname); }} onCreated={() => router.refresh()} />}
      {copyId && <ManualInvoiceDialog copyFromId={copyId} onClose={() => setCopyId(null)} onCreated={() => router.refresh()} />}
      <InvoicePreviewDialog open={doc} onClose={() => setDoc(null)} />
    </div>
  );
}
