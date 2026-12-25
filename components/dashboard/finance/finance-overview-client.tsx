"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowDownRight, ArrowRight, ArrowUpRight, CheckCircle2, ChevronRight, Loader2, Play, TriangleAlert } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/dashboard/list-page";
import { StatTile, StatGroup } from "@/components/dashboard/stat-tile";
import { CardShell, Legend } from "@/components/dashboard/analytics/viz";
import { getSalesRegisterCsvAction, runFinanceRetryAction, runFinanceScanAction } from "@/lib/actions/finance.actions";
import type { FinanceConfig, FinanceDashboard } from "@/lib/finance-types";
import { compactRupees, formatDate, formatRupees, monthLabel } from "./finance-ui";
import { useMyAccess } from "@/components/dashboard/access-context";

const MonthlyBars = dynamic(() => import("./finance-charts").then((m) => m.MonthlyBars), { ssr: false, loading: () => <Skeleton className="h-56 w-full" /> });

const C_PRICE = "var(--viz-confirmed)";
const C_GST = "var(--viz-pending)";
const C_COMMISSION = "var(--viz-dismissed)";
const C_BONUS = "var(--viz-false-alarm)";

/** Change against last month in plain words. More money is good news, but the colour stays neutral like the other tiles. */
function MoneyDelta({ now, prev }: { now: number; prev: number }) {
  if (prev === 0) return <span className="text-[12px] text-muted-foreground/70">{now > 0 ? "first month with invoices" : "no invoices last month"}</span>;
  const change = (now - prev) / prev;
  const Icon = change >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="flex items-center gap-0.5 text-[12px] text-muted-foreground" title={`${formatRupees(prev)} last month`}>
      <Icon className="size-3" />
      {Math.abs(change * 100).toFixed(Math.abs(change) >= 0.1 ? 0 : 1)}% vs last month
    </span>
  );
}

export function FinanceOverviewClient({ dashboard, config }: { dashboard: FinanceDashboard | null; config: FinanceConfig | null }) {
  const me = useMyAccess();
  const [running, setRunning] = React.useState<"retry" | "scan" | null>(null);

  const run = async (which: "retry" | "scan") => {
    setRunning(which);
    if (which === "retry") {
      const res = await runFinanceRetryAction();
      if (res.success && res.data) toast.success(`Looked at ${res.data.looked}, finished ${res.data.finished}, still open ${res.data.failed}`);
      else toast.error(res.error || "The retry failed");
    } else {
      const res = await runFinanceScanAction();
      if (res.success && res.data) toast.success(res.data.skipped ? res.data.skipped : `${res.data.candidates} behind, ${res.data.scanned} checked, ${res.data.invoicesCreated} invoices made, ${res.data.failed} failed`);
      else toast.error(res.error || "The scan failed");
    }
    setRunning(null);
  };

  if (!dashboard) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Money overview" subtitle="Customer invoices, GST and vendor commission at a glance." />
        <p className="text-xs text-muted-foreground">Could not load the finance figures. Try again in a moment.</p>
      </div>
    );
  }

  const d = dashboard;
  const t = d.totals;
  const gst = d.gstSplit;
  const gstTotal = gst.cgstPaise + gst.sgstPaise + gst.igstPaise;
  const funnel = d.referralFunnel;
  const maxEarned = Math.max(1, ...d.topVendors.map((v) => v.earnedPaise));
  // One-time sales are counted with the subscription invoices on this screen (deposits are not sales)
  const priceData = d.months.map((m) => ({ label: monthLabel(m.month), price: m.invoices.taxablePaise + m.manualInvoices.taxablePaise, gst: m.invoices.gstPaise + m.manualInvoices.gstPaise }));
  const cur = d.months[d.months.length - 1];
  const mi = t.manualInvoices;
  const commissionData = d.months.map((m) => ({ label: monthLabel(m.month), commission: m.commission.commissionPaise, bonus: m.commission.bonusPaise }));
  const allGood = d.readiness.invoicingReady && d.attention.needsAttention === 0 && d.attention.unfinished === 0;
  const holdDays = config?.holdDays ?? 7;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Money overview" subtitle="Customer invoices, GST and vendor commission at a glance. Commission figures are before any tax deduction." />

      {/* What needs you */}
      <div className="flex flex-col gap-2">
        {!d.readiness.invoicingReady && (
          <Banner tone="warn" title="Invoices are not being written yet. Still to set up:" action={<LinkButton href="/dashboard/finance/settings" label="Open settings" />}>
            <ul className="list-disc pl-4">
              {d.readiness.missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </Banner>
        )}
        {d.attention.needsAttention > 0 && (
          <Banner tone="bad" title={`${d.attention.needsAttention} payment${d.attention.needsAttention === 1 ? "" : "s"} could not be invoiced and need a person`}>
            Usually an old subscription with no billing details. It has to be fixed by hand before the payment can be invoiced.
          </Banner>
        )}
        {d.attention.unfinished > 0 && (
          <Banner tone="info" title={`${d.attention.unfinished} payment${d.attention.unfinished === 1 ? " is" : "s are"} waiting to be invoiced`}>
            Use &ldquo;Finish unfinished invoices&rdquo; at the bottom of this page, or wait for the scheduled job.
          </Banner>
        )}
        {allGood && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-foreground">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
            Everything is up to date: invoicing is set up and every payment has been invoiced.
          </div>
        )}
      </div>

      {/* Numbers that matter */}
      <StatGroup>
        <StatTile label="Invoiced this month" value={formatRupees(d.thisMonth.invoicedPaise + d.thisMonth.manualInvoicedPaise)} note={`${d.thisMonth.count + d.thisMonth.manualCount} invoices${d.thisMonth.manualCount ? ` · ${d.thisMonth.manualCount} one-time` : ""}`} footer={<MoneyDelta now={d.thisMonth.invoicedPaise + d.thisMonth.manualInvoicedPaise} prev={d.thisMonth.previousInvoicedPaise + (d.months[d.months.length - 2]?.manualInvoices.totalPaise ?? 0)} />} info="Subscription invoices plus one-time invoices (devices, services, pre-bookings) this calendar month (IST), with GST. Security deposits are not counted." />
        <StatTile label="GST collected this month" value={formatRupees(d.thisMonth.gstPaise + cur.manualInvoices.gstPaise)} note={`all time ${compactRupees(t.invoices.gstPaise + mi.gstPaise)}`} info="The GST part of this month's invoices. It is the amount you owe the government for these sales." />
        <StatTile label="Vendor commission earned" value={formatRupees(t.commission.accruedPaise)} note={`${compactRupees(t.commission.commissionPaise)} commission · ${compactRupees(t.commission.bonusPaise)} bonus`} info="All commission and bonus vendors have earned so far, before any tax deduction." />
        <StatTile label="Awaiting settlement" value={formatRupees(t.commission.payablePaise)} note={`${formatRupees(t.commission.onHoldPaise)} on hold`} info={`Earned and past the ${holdDays}-day hold, before any tax deduction and not in a settlement statement yet. It is settled on the 1st of the month; withdrawals are approved under Payments & withdrawals.`} />
      </StatGroup>

      {/* One-time invoices: devices, services, pre-bookings and deposits */}
      <StatGroup>
        <StatTile label="One-time sales" value={formatRupees(mi.totalPaise)} note={`${mi.count} invoices · ${compactRupees(mi.gstPaise)} GST`} info="All issued one-time invoices that are not cancelled (hardware, services, pre-bookings). Already included in the invoiced and GST figures above." />
        <StatTile label="One-time invoices unpaid" value={formatRupees(mi.unpaidPaise)} note={`${mi.unpaidCount} waiting for payment`} info="Issued one-time invoices that have not been marked paid." />
        <StatTile label="Deposits held" value={formatRupees(mi.deposits.heldPaise)} note={`${mi.deposits.heldCount} paid deposits`} info="Security deposits received. This is money we hold for vendors, not income, and it carries no GST." />
        <div className="flex items-center justify-end">{me.can("SALES_REGISTER_DOWNLOAD") && <SalesRegisterButton />}</div>
      </StatGroup>

      {/* Trends */}
      <div className="grid gap-4 lg:grid-cols-2">
        <CardShell title="Invoiced by month" subtitle="Price and GST, last 6 months" info="The total of the invoices issued in each month, split into the price and the GST on top of it." action={<Legend items={[{ label: "Price", color: C_PRICE }, { label: "GST", color: C_GST }]} />}>
          <MonthlyBars data={priceData} series={[{ key: "price", label: "Price", color: C_PRICE }, { key: "gst", label: "GST", color: C_GST }]} />
        </CardShell>
        <CardShell title="Vendor commission by month" subtitle="By the month of the payment that earned it" info="Commission and bonus earned, grouped by the month of the customer payment behind them." action={<Legend items={[{ label: "Commission", color: C_COMMISSION }, { label: "Bonus", color: C_BONUS }]} />}>
          <MonthlyBars data={commissionData} series={[{ key: "commission", label: "Commission", color: C_COMMISSION }, { key: "bonus", label: "Bonus", color: C_BONUS }]} />
        </CardShell>
      </div>

      {/* Breakdowns */}
      <div className="grid gap-4 lg:grid-cols-3">
        <CardShell title="How GST splits" subtitle="All invoices" info="Customers in the same state as the company pay CGST + SGST. Customers in another state pay IGST. The total GST is the same either way.">
          {gstTotal === 0 ? (
            <p className="text-xs text-muted-foreground">No invoices yet.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex h-3 overflow-hidden rounded-full bg-muted">
                <span style={{ width: `${(gst.cgstPaise / gstTotal) * 100}%`, background: C_PRICE }} />
                <span style={{ width: `${(gst.sgstPaise / gstTotal) * 100}%`, background: "var(--viz-dismissed)" }} />
                <span style={{ width: `${(gst.igstPaise / gstTotal) * 100}%`, background: C_GST }} />
              </div>
              {[
                ["CGST", gst.cgstPaise, C_PRICE],
                ["SGST", gst.sgstPaise, "var(--viz-dismissed)"],
                ["IGST", gst.igstPaise, C_GST],
              ].map(([label, amount, color]) => (
                <div key={label as string} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <span className="inline-block size-2.5 rounded-[3px]" style={{ background: color as string }} />
                    {label as string}
                  </span>
                  <span className="tabular-nums text-foreground">
                    {formatRupees(amount as number)} <span className="text-muted-foreground">({Math.round(((amount as number) / gstTotal) * 100)}%)</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardShell>

        <CardShell title="Referral funnel" subtitle="All vendors" info="A referral starts pending when a customer signs up with a vendor's code. It becomes successful when that customer pays for a subscription in time, otherwise it expires.">
          {funnel.total === 0 ? (
            <p className="text-xs text-muted-foreground">No referrals yet.</p>
          ) : (
            <div className="space-y-3">
              {[
                ["Successful", funnel.successful, "var(--viz-dismissed)", "Paid for a subscription in time"],
                ["Pending", funnel.pending, "var(--viz-pending)", "Signed up, not bought yet"],
                ["Expired", funnel.expired, "var(--viz-false-alarm)", "Validity ran out first"],
              ].map(([label, count, color, hint]) => (
                <div key={label as string}>
                  <div className="mb-1 flex items-baseline justify-between text-xs">
                    <span className="text-foreground">{label as string}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {count as number} <span className="text-[12px]">({Math.round(((count as number) / funnel.total) * 100)}%)</span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full" style={{ width: `${((count as number) / funnel.total) * 100}%`, background: color as string }} />
                  </div>
                  <p className="mt-0.5 text-[12px] text-muted-foreground">{hint as string}</p>
                </div>
              ))}
            </div>
          )}
        </CardShell>

        <CardShell title="Top vendors" subtitle="By commission earned" action={<LinkButton href="/dashboard/finance/vendors" label="All vendors" />}>
          {d.topVendors.length === 0 ? (
            <p className="text-xs text-muted-foreground">No commission earned yet. Give a vendor a deal to start.</p>
          ) : (
            <ul className="space-y-3">
              {d.topVendors.map((v) => (
                <li key={v.vendorAccountId}>
                  <Link href={`/dashboard/vendors/${v.vendorAccountId}?tab=money`} className="group block">
                    <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-foreground group-hover:underline">{v.name}</span>
                      <span className="shrink-0 tabular-nums text-foreground">{formatRupees(v.earnedPaise)}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full" style={{ width: `${(v.earnedPaise / maxEarned) * 100}%`, background: C_COMMISSION }} />
                    </div>
                    <p className="mt-0.5 text-[12px] text-muted-foreground">
                      {formatRupees(v.payablePaise)} payable · {v.sales} sale{v.sales === 1 ? "" : "s"}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardShell>
      </div>

      {/* Latest activity and next steps */}
      <div className="grid gap-4 lg:grid-cols-3">
        <CardShell title="Latest customer invoices" className="lg:col-span-2" action={<LinkButton href="/dashboard/finance/invoices" label="All customer invoices" />} flush>
          {d.recentInvoices.length === 0 ? (
            <p className="px-4 pb-4 text-xs text-muted-foreground">No invoices yet. They appear after a customer&apos;s subscription payment, once invoicing is set up.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-border/40">
                {d.recentInvoices.map((i) => (
                  <tr key={i.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-mono text-muted-foreground">{i.invoiceNumber}</td>
                    <td className="px-2 py-2.5 font-medium text-foreground">{i.customerName}</td>
                    <td className="px-2 py-2.5 text-muted-foreground">{formatDate(i.issuedAt)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(i.totalPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardShell>
        <CardShell title="Vendors" subtitle="Who is earning">
          <div className="space-y-2 text-xs">
            <p className="text-foreground">
              <span className="text-2xl font-semibold tracking-tight">{t.vendorsWithRunningDeal}</span> <span className="text-muted-foreground">of {t.vendorsTotal} vendors have a running deal</span>
            </p>
            {t.vendorsTotal - t.vendorsWithRunningDeal > 0 && <p className="text-muted-foreground">{t.vendorsTotal - t.vendorsWithRunningDeal} have none, so they earn nothing new until you give them one.</p>}
            <LinkButton href="/dashboard/finance/vendors" label="Open vendors" />
          </div>
        </CardShell>
      </div>

      {/* How it works */}
      <CardShell title="How the money flows" subtitle="What happens after a customer pays. Each step opens its screen.">
        <ol className="grid gap-3 text-xs sm:grid-cols-5">
          {[
            ["1. Customer pays", "A monthly subscription payment is captured.", "/dashboard/subscriptions", "Subscriptions"],
            ["2. Invoice", "Our GST invoice is written, with CGST + SGST or IGST.", "/dashboard/finance/invoices", "Customer invoices"],
            [`3. On hold for ${holdDays} days`, "If the customer was referred under a deal, commission and any bonus are recorded and held.", "/dashboard/finance/vendors", "Vendors"],
            ["4. Settled", "On the 1st of each month, released commission is settled: GST and TDS are worked out, the net amount becomes withdrawable, and the vendor gets a commission invoice.", "/dashboard/finance/payouts", "Payments & withdrawals"],
            ["5. Paid", "The vendor asks to withdraw. You approve, pay from the bank and record the bank reference.", "/dashboard/finance/payouts", "Payments & withdrawals"],
          ].map(([title, text, href, label], i) => (
            <li key={title} className="flex gap-2">
              <div className="flex flex-1 flex-col rounded-md border border-border/50 p-3">
                <p className="font-medium text-foreground">{title}</p>
                <p className="mt-0.5 flex-1 text-muted-foreground">{text}</p>
                <div className="mt-2">
                  <LinkButton href={href} label={label} />
                </div>
              </div>
              {i < 4 && <ChevronRight className="mt-4 hidden size-4 shrink-0 text-muted-foreground/50 sm:block" />}
            </li>
          ))}
        </ol>
      </CardShell>

      {/* Maintenance */}
      <CardShell title="Run now" subtitle="These also run automatically on a schedule. Use them to check, or after fixing something.">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={running !== null} onClick={() => run("retry")} className="h-8 gap-1.5 text-xs font-normal">
            {running === "retry" ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
            Finish unfinished invoices
          </Button>
          <Button size="sm" variant="outline" disabled={running !== null} onClick={() => run("scan")} className="h-8 gap-1.5 text-xs font-normal">
            {running === "scan" ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
            Scan for missed charges
          </Button>
        </div>
        <p className="mt-2 text-[12px] text-muted-foreground">
          The first finishes charges whose step did not complete (Razorpay was slow, or details were missing). The second finds active subscriptions Razorpay says are paid ahead of what we invoiced, which means a payment we were never told about.
        </p>
      </CardShell>
    </div>
  );
}

function Banner({ tone, title, children, action }: { tone: "warn" | "bad" | "info"; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  const style = tone === "warn" ? "border-amber-500/40 bg-amber-500/10" : tone === "bad" ? "border-destructive/30 bg-destructive/10" : "border-sky-500/30 bg-sky-500/10";
  return (
    <div className={`flex items-start gap-3 rounded-lg border p-3 text-xs ${style}`}>
      <TriangleAlert className={`mt-0.5 size-4 shrink-0 ${tone === "bad" ? "text-destructive" : tone === "warn" ? "text-amber-600" : "text-sky-600"}`} />
      <div className="flex-1 space-y-1">
        <p className="font-medium text-foreground">{title}</p>
        {children && <div className="text-muted-foreground">{children}</div>}
      </div>
      {action}
    </div>
  );
}

/** The accountant's spreadsheet: every outward invoice for a date range, cancelled ones marked. */
function SalesRegisterButton() {
  const [busy, setBusy] = React.useState(false);
  const download = async () => {
    setBusy(true);
    const res = await getSalesRegisterCsvAction({});
    setBusy(false);
    if (!res.success || res.data == null) return toast.error(res.error || "Could not build the sales register");
    const url = URL.createObjectURL(new Blob([res.data], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "sales-register.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Button type="button" variant="outline" size="sm" onClick={download} disabled={busy} className="h-8 gap-1.5 text-xs font-normal">
      {busy && <Loader2 className="size-3.5 animate-spin" />}
      Download sales register (CSV)
    </Button>
  );
}

function LinkButton({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
      {label}
      <ArrowRight className="size-3" />
    </Link>
  );
}
