"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { StatTile } from "@/components/dashboard/stat-tile";
import { cancelPayoutAction } from "@/lib/actions/finance.actions";
import type { PayoutStatementDetail } from "@/lib/finance-types";
import { CommissionDocumentDialog } from "./commission-document-dialog";
import { ErrorBox, PAYOUT_STATUS, SectionCard, TDS_BASIS_TEXT, WITHDRAWAL_STATUS, formatDate, formatDateTime, formatRupees, percentFromBps } from "./finance-ui";

/** One monthly settlement statement: how the amount was worked out, the entries in it, and the document the vendor downloads. */
export function PayoutDetailClient({ initial }: { initial: PayoutStatementDetail }) {
  const [s, setS] = React.useState(initial);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [docOpen, setDocOpen] = React.useState(false);
  const badge = PAYOUT_STATUS[s.status];
  const canCancel = s.status === "SETTLED" && !s.withdrawalId && !s.invoiceNumber;
  const wBadge = s.withdrawalStatus ? WITHDRAWAL_STATUS[s.withdrawalStatus] : null;

  return (
    <div className="flex flex-col gap-4">
      <Link href="/dashboard/finance/payouts" className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" />
        All vendor payments
      </Link>

      <div className="flex flex-col gap-3 rounded-lg border border-border/60 bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-lg font-semibold tracking-tight text-foreground">{s.statementNumber}</h1>
            <Badge variant={badge.variant} className="px-1.5 py-0 text-[10px]">
              {badge.label}
            </Badge>
            {wBadge && s.withdrawalId && (
              <Link href={`/dashboard/finance/payouts/withdrawals/${s.withdrawalId}`}>
                <Badge variant={wBadge.variant} className="px-1.5 py-0 text-[10px]">
                  In {s.withdrawalNumber}: {wBadge.label}
                </Badge>
              </Link>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            <Link href={`/dashboard/finance/vendors/${s.vendorAccountId}`} className="font-medium text-foreground hover:underline">
              {s.vendorName}
            </Link>{" "}
            · everything released up to {formatDate(s.periodEnd)} · {s.entryCount} entr{s.entryCount === 1 ? "y" : "ies"}
          </p>
        </div>
        {canCancel && (
          <Button size="sm" variant="ghost" onClick={() => setCancelOpen(true)} disabled={!!busy} className="h-8 text-xs font-normal text-muted-foreground">
            Cancel statement
          </Button>
        )}
      </div>
      <ErrorBox message={error} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Commission and bonus" value={formatRupees(s.grossPaise)} note="All-in, before TDS" info="The agreed commission and bonus. For a GST-registered vendor their GST is inside this amount." />
        <StatTile label="Of which GST" value={s.gstPaise ? formatRupees(s.gstPaise) : "-"} note={s.vendorGstin ? `${s.commissionGstRatePercent ?? 0}% inside the amount · ${formatRupees(s.taxablePaise)} without GST` : "Vendor is not GST-registered"} />
        <StatTile label="TDS deducted" value={s.tdsPaise ? `-${formatRupees(s.tdsPaise)}` : "-"} note={s.tdsSection ? `Section ${s.tdsSection} · on ${formatRupees(s.taxablePaise)}` : undefined} info="TDS is worked out on the amount without GST." />
        <StatTile label="Net (withdrawable)" value={formatRupees(s.netPaise)} note="Commission - TDS" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="How the amount was worked out" subtitle="Kept exactly as it was when the statement was made, even if settings change later.">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
            <dt className="text-muted-foreground">TDS rule</dt>
            <dd className="text-foreground">
              {TDS_BASIS_TEXT[s.tdsBasis]}
              {s.tdsRateBps > 0 && ` (${percentFromBps(s.tdsRateBps)}${s.tdsSection ? `, section ${s.tdsSection}` : ""})`}
            </dd>
            <dt className="text-muted-foreground">Vendor PAN</dt>
            <dd className="font-mono text-foreground">{s.vendorPan}</dd>
            <dt className="text-muted-foreground">Vendor GSTIN</dt>
            <dd className="font-mono text-foreground">{s.vendorGstin ?? "Not registered"}</dd>
            <dt className="text-muted-foreground">Made on</dt>
            <dd className="text-foreground">{formatDateTime(s.createdAt)}</dd>
            {s.cancelledAt && (
              <>
                <dt className="text-muted-foreground">Cancelled</dt>
                <dd className="text-foreground">{formatDateTime(s.cancelledAt)}</dd>
              </>
            )}
          </dl>
        </SectionCard>

        <SectionCard
          title={s.documentType === "TAX_INVOICE" ? "The vendor's tax invoice" : "The vendor's commission statement"}
          subtitle={s.documentType === "TAX_INVOICE" ? "We prepare it for the vendor, with the vendor as the supplier, in the vendor's own number series. They download it from their app." : "The vendor is not GST-registered, so this is a statement, not a tax invoice. They download it from their app."}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <p className="font-mono text-sm text-foreground">{s.invoiceNumber ?? s.statementNumber}</p>
              <p className="text-muted-foreground">{s.invoiceDate ? `Dated ${formatDate(s.invoiceDate)}` : `Made ${formatDate(s.createdAt)}`}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setDocOpen(true)} className="h-8 gap-1.5 text-xs font-normal">
              <FileText className="size-3.5" />
              View document
            </Button>
          </div>
        </SectionCard>
      </div>

      <div className={`${SURFACE} overflow-hidden`}>
        <div className="border-b border-border/40 px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">What is in this statement</h2>
          <p className="text-xs text-muted-foreground">Each commission and bonus entry, with the invoice it came from.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>Type</th>
                <th className={TH}>Customer</th>
                <th className={TH}>Invoice</th>
                <th className={`${TH} text-right`}>Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {s.entries.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3">
                    <Badge variant={e.kind === "BONUS" ? "info" : "secondary"} className="px-1.5 py-0 text-[10px]">
                      {e.kind === "BONUS" ? "Bonus" : "Commission"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-medium text-foreground">{e.customerName}</td>
                  <td className="px-4 py-3 font-mono text-muted-foreground">{e.invoiceNumber}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatRupees(e.amountPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {docOpen && <CommissionDocumentDialog statementId={s.id} number={s.invoiceNumber ?? s.statementNumber} isInvoice={s.documentType === "TAX_INVOICE"} onClose={() => setDocOpen(false)} />}
      <ConfirmModal
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel this statement?"
        description="The commission and bonus in it go back to 'Awaiting settlement' and are settled again next time. Nothing is lost. A statement that has a tax invoice, or that is in a withdrawal, cannot be cancelled."
        confirmText="Cancel statement"
        variant="destructive"
        loading={busy === "cancel"}
        onConfirm={async () => {
          setBusy("cancel");
          setError(null);
          const res = await cancelPayoutAction(s.id);
          setBusy(null);
          setCancelOpen(false);
          if (res.success && res.data) {
            setS(res.data);
            toast.success("Statement cancelled");
          } else setError(res.error || "Could not cancel");
        }}
      />
    </div>
  );
}
