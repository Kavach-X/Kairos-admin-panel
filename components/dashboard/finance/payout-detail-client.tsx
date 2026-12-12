"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { StatTile } from "@/components/dashboard/stat-tile";
import { cancelPayoutAction, recordVendorInvoiceAction } from "@/lib/actions/finance.actions";
import type { PayoutStatementDetail } from "@/lib/finance-types";
import { ErrorBox, Field, PAYOUT_STATUS, SectionCard, TDS_BASIS_TEXT, WITHDRAWAL_STATUS, formatDate, formatDateTime, formatRupees, inputDate, percentFromBps, startOfIstDay } from "./finance-ui";

/** One monthly settlement statement: how the amount was worked out, the entries in it, and (for a GST-registered vendor) their invoice. */
export function PayoutDetailClient({ initial }: { initial: PayoutStatementDetail }) {
  const [s, setS] = React.useState(initial);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [invoiceNo, setInvoiceNo] = React.useState(s.vendorInvoiceNumber ?? "");
  const [invoiceDay, setInvoiceDay] = React.useState(inputDate(s.vendorInvoiceDate));
  const badge = PAYOUT_STATUS[s.status];
  const canCancel = s.status === "SETTLED" && !s.withdrawalId;
  const wBadge = s.withdrawalStatus ? WITHDRAWAL_STATUS[s.withdrawalStatus] : null;

  const saveInvoice = async () => {
    setBusy("invoice");
    setError(null);
    const res = await recordVendorInvoiceAction(s.id, { number: invoiceNo.trim(), date: startOfIstDay(invoiceDay) });
    setBusy(null);
    if (res.success && res.data) {
      setS(res.data);
      toast.success("Vendor invoice recorded");
    } else setError(res.error || "Could not save");
  };

  return (
    <div className="flex flex-col gap-4">
      <Link href="/dashboard/finance/payouts" className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" />
        All payouts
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
        <StatTile label="Commission and bonus" value={formatRupees(s.grossPaise)} note="Before tax" />
        <StatTile label="GST on commission" value={s.gstPaise ? `+${formatRupees(s.gstPaise)}` : "-"} note={s.vendorGstin ? `${s.commissionGstRatePercent ?? 0}% · paid on top` : "Vendor is not GST-registered"} />
        <StatTile label="TDS deducted" value={s.tdsPaise ? `-${formatRupees(s.tdsPaise)}` : "-"} note={s.tdsSection ? `Section ${s.tdsSection}` : undefined} />
        <StatTile label="Net (withdrawable)" value={formatRupees(s.netPaise)} note="Commission + GST - TDS" />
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

        {s.gstPaise > 0 && (
          <SectionCard title="The vendor's invoice" subtitle="GST is paid only against the vendor's own tax invoice for this commission. Without it a withdrawal cannot be approved.">
            {s.status === "SETTLED" ? (
              <div className="grid gap-3">
                <Field label="Invoice number">
                  <Input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} className="font-mono text-xs" maxLength={40} />
                </Field>
                <Field label="Invoice date">
                  <Input type="date" value={invoiceDay} onChange={(e) => setInvoiceDay(e.target.value)} className="text-xs" max={new Date().toISOString().slice(0, 10)} />
                </Field>
                <Button size="sm" disabled={busy === "invoice" || !invoiceNo.trim() || !invoiceDay} onClick={saveInvoice} className="h-8 w-fit gap-1.5 text-xs font-normal">
                  {busy === "invoice" && <Loader2 className="size-3.5 animate-spin" />}
                  Save invoice
                </Button>
              </div>
            ) : (
              <p className="text-xs text-foreground">
                <span className="font-mono">{s.vendorInvoiceNumber}</span> · {formatDate(s.vendorInvoiceDate)}
              </p>
            )}
          </SectionCard>
        )}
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

      <ConfirmModal
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel this statement?"
        description="The commission and bonus in it go back to 'Awaiting settlement' and are settled again next time. Nothing is lost. A statement that is in a withdrawal cannot be cancelled."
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
