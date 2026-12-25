import Link from "next/link";
import { AlertTriangle, CheckCircle2, ChevronRight, CircleAlert, Info } from "@/components/icons";
import { getDashboardStatsAction } from "@/lib/actions/dashboard.actions";
import { getSubscriptionsAction } from "@/lib/actions/billing.actions";
import { getFinanceSettingsAction, getManualInvoicesAction, getWithdrawalsAction } from "@/lib/actions/finance.actions";
import { getOverviewDevices, getOverviewInsights, isDeployed, isOnline } from "@/lib/data/overview-data";
import { CardShell } from "@/components/dashboard/analytics/viz";
import { formatNumber } from "@/components/dashboard/analytics/format";
import { formatRupees } from "@/components/dashboard/billing/billing-format";

type Severity = "critical" | "warning" | "info";
type Area = "Approvals & money" | "Fleet & AI" | "Support" | "Setup";

interface Item {
  area: Area;
  severity: Severity;
  count: number;
  title: string;
  detail: string;
  href: string;
}

// Status colour always travels with an icon and text, never alone.
const SEVERITY: Record<Severity, { icon: typeof AlertTriangle; className: string; label: string; rank: number }> = {
  critical: { icon: CircleAlert, className: "text-red-600 dark:text-red-400", label: "Urgent", rank: 0 },
  warning: { icon: AlertTriangle, className: "text-amber-600 dark:text-amber-400", label: "Check", rank: 1 },
  info: { icon: Info, className: "text-sky-600 dark:text-sky-400", label: "To do", rank: 2 },
};
/** Subscription lists come back as plain arrays (no total), so a full page is shown as "200+". */
const LIST = 200;
const AREAS: Area[] = ["Approvals & money", "Fleet & AI", "Support", "Setup"];

/**
 * The admin's inbox: everything waiting on a person, from every module, most urgent first; empty sections are hidden.
 * Each source loads on its own, so one slow service hides only its own rows.
 */
export async function NeedsAttention() {
  const [statsRes, dayRes, weekRes, devicesRes, requested, approved, unpaid, grace, suspended, pending, settings] = await Promise.all([
    getDashboardStatsAction(),
    getOverviewInsights(1),
    getOverviewInsights(7),
    getOverviewDevices(),
    getWithdrawalsAction({ status: "REQUESTED", limit: 1 }),
    getWithdrawalsAction({ status: "APPROVED", limit: 1 }),
    getManualInvoicesAction({ status: "ISSUED", limit: 200 }),
    getSubscriptionsAction({ status: "GRACE", limit: LIST }),
    getSubscriptionsAction({ status: "SUSPENDED", limit: LIST }),
    getSubscriptionsAction({ status: "PENDING", limit: LIST }),
    getFinanceSettingsAction(),
  ]);
  const stats = statsRes.data;
  const day = dayRes.data;
  const week = weekRes.data;
  const devices = devicesRes.data?.items ?? [];
  const offline = devices.filter((d) => isDeployed(d) && !isOnline(d)).length;
  const maintenance = devices.filter((d) => d.inventory_status === "MAINTENANCE").length;
  const stuck = week ? week.pipeline.stuckThumbnails + week.pipeline.stuckVideos : 0;
  const failed = week ? week.pipeline.failedThumbnails + week.pipeline.failedVideos : 0;
  const unpaidItems = unpaid.success && unpaid.data ? unpaid.data.items : [];
  const unpaidCount = unpaid.success && unpaid.data ? unpaid.data.pagination.total : 0;
  const unpaidSum = unpaidItems.reduce((a, i) => a + i.totalPaise, 0);
  const subs = (r: { success: boolean; data?: unknown[] }) => (r.success && r.data ? r.data.length : 0);
  const config = settings.success ? settings.data : undefined;

  const candidates: Item[] = [
    // Money and approvals
    { area: "Approvals & money", severity: "critical", count: requested.success && requested.data ? requested.data.pagination.total : 0, title: "Withdrawals to approve", detail: "Vendors asked to take out their commission", href: "/dashboard/finance/payouts" },
    { area: "Approvals & money", severity: "warning", count: approved.success && approved.data ? approved.data.pagination.total : 0, title: "Approved withdrawals to pay", detail: "Send the bank transfer, then mark them paid", href: "/dashboard/finance/payouts" },
    { area: "Approvals & money", severity: "warning", count: stats?.vendors.pending ?? 0, title: "Vendor approvals", detail: "Partners waiting for KYC verification", href: "/dashboard/vendors" },
    { area: "Approvals & money", severity: "warning", count: subs(grace), title: "Subscriptions with failed payments", detail: "Razorpay is retrying for about 3 days; the customer should update the card", href: "/dashboard/subscriptions?tab=GRACE" },
    { area: "Approvals & money", severity: "critical", count: subs(suspended), title: "Subscriptions suspended", detail: "Payment retries ran out: the service for these devices is paused", href: "/dashboard/subscriptions?tab=SUSPENDED" },
    { area: "Approvals & money", severity: "info", count: unpaidCount, title: "Unpaid manual invoices", detail: `${unpaidCount > unpaidItems.length ? "At least " : ""}${formatRupees(unpaidSum)} still to collect`, href: "/dashboard/finance/manual-invoices" },
    { area: "Approvals & money", severity: "info", count: subs(pending), title: "Subscriptions waiting for first payment", detail: "Created, but the customer has not paid yet", href: "/dashboard/subscriptions?tab=PENDING" },
    // Fleet and AI
    { area: "Fleet & AI", severity: "critical", count: offline, title: `${offline === 1 ? "Device" : "Devices"} offline`, detail: "Installed at a customer site but not connected", href: "/dashboard/devices" },
    { area: "Fleet & AI", severity: "warning", count: day?.totals.confirmed ?? 0, title: "Confirmed threats today", detail: "Real incidents in the last 24 hours", href: "/dashboard/activity?tab=confirmed&range=24h" },
    { area: "Fleet & AI", severity: "warning", count: stuck, title: "Media stuck in AI", detail: "Still waiting more than 10 minutes (last 7 days)", href: "/dashboard/analytics?days=7" },
    { area: "Fleet & AI", severity: "warning", count: failed, title: "AI analysis failures", detail: "Photos or clips the AI could not check (last 7 days)", href: "/dashboard/analytics?days=7" },
    { area: "Fleet & AI", severity: "info", count: maintenance, title: "Devices in maintenance", detail: "Pulled for diagnostics or repair", href: "/dashboard/devices" },
    // Support
    { area: "Support", severity: "info", count: stats?.tickets.open ?? 0, title: "Open support tickets", detail: "Waiting for review or a technician", href: "/dashboard/tickets" },
    // Setup gaps (one row each, not a count)
    { area: "Setup", severity: "warning", count: config && !config.invoicingReady ? 1 : 0, title: "Invoicing is not set up", detail: config?.missing.join(" · ") || "", href: "/dashboard/finance/settings" },
    { area: "Setup", severity: "info", count: config && !config.payoutReady ? 1 : 0, title: "Payout tax settings missing", detail: "Needed before the monthly vendor settlement can run", href: "/dashboard/finance/settings" },
  ];
  const items = candidates.filter((i) => i.count > 0);
  const total = items.filter((i) => i.area !== "Setup").reduce((a, i) => a + i.count, 0);

  return (
    <CardShell
      title="Waiting on you"
      subtitle={items.length ? `${formatNumber(total)} things across ${items.length} ${items.length === 1 ? "list" : "lists"}, most urgent first` : "Nothing waiting on you"}
      info="Your inbox, built from live data across every module: approvals, money to collect or pay, offline devices, AI problems, tickets and setup gaps. Only things that need action are shown. Click one to go where you can deal with it."
      className="h-full"
    >
      {items.length === 0 ? (
        <div className="flex items-center gap-2.5 rounded-md border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div>
            <p className="font-medium text-foreground">All clear</p>
            <p className="text-[12px] text-muted-foreground">No approvals, payments or problems are waiting.</p>
          </div>
        </div>
      ) : (
        <div className="-mx-4 -my-4">
          {AREAS.map((area) => {
            const rows = items.filter((i) => i.area === area).sort((a, b) => SEVERITY[a.severity].rank - SEVERITY[b.severity].rank);
            if (rows.length === 0) return null;
            return (
              <section key={area}>
                <h3 className="border-b border-border/40 bg-muted/20 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{area}</h3>
                <ul className="divide-y divide-border/40">
                  {rows.map((item) => {
                    const sev = SEVERITY[item.severity];
                    const Icon = sev.icon;
                    return (
                      <li key={item.title}>
                        <Link href={item.href} className="group flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/30">
                          <Icon className={`size-4 shrink-0 ${sev.className}`} aria-label={sev.label} />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-foreground group-hover:text-primary">
                              {area !== "Setup" && <span className="font-mono">{item.count >= LIST && item.title.startsWith("Subscriptions") ? `${LIST}+` : formatNumber(item.count)} </span>}
                              {item.title}
                            </p>
                            <p className="truncate text-[12px] text-muted-foreground">{item.detail}</p>
                          </div>
                          <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </CardShell>
  );
}
