"use client";

import * as React from "react";
import { CreditCard, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyTableRow, PageHeader, SearchBox, StatusTabs } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { getSubscriptionsAction } from "@/lib/actions/billing.actions";
import type { BillingPlan, SubscriptionRow, SubscriptionStatus } from "@/lib/types";
import { STATUS_BADGE, formatDate, formatRupees } from "./billing-format";
import { CreateSubscriptionModal } from "./create-subscription-modal";
import { SubscriptionDetailDialog } from "./subscription-detail-dialog";

type Tab = "ALL" | SubscriptionStatus;

export function SubscriptionsPageClient({ initialRows, plans }: { initialRows: SubscriptionRow[]; plans: BillingPlan[] }) {
  const [rows, setRows] = React.useState(initialRows);
  const [tab, setTab] = React.useState<Tab>("ALL");
  const [search, setSearch] = React.useState("");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [openId, setOpenId] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    const res = await getSubscriptionsAction({ limit: 200 });
    if (res.success && res.data) setRows(res.data);
  }, []);

  const count = (s: SubscriptionStatus) => rows.filter((r) => r.status === s).length;
  const term = search.trim().toLowerCase();
  const visible = rows.filter(
    (r) =>
      (tab === "ALL" || r.status === tab) &&
      (!term ||
        r.deviceId.toLowerCase().includes(term) ||
        r.businessAccount.name.toLowerCase().includes(term) ||
        r.planPrice.plan.name.toLowerCase().includes(term))
  );
  const needsAttention = count("GRACE") + count("SUSPENDED");

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Subscriptions"
        subtitle={`${rows.length} total · ${count("ACTIVE")} active${needsAttention ? ` · ${needsAttention} with a payment problem` : ""} · monthly amount is what the customer is charged, including GST`}
        actions={
          <>
            <SearchBox value={search} onChange={setSearch} placeholder="Search device, customer, plan..." className="w-64" />
            <Button size="sm" onClick={() => setCreateOpen(true)} className="h-8 gap-1.5 text-xs font-normal">
              <Plus className="h-3.5 w-3.5" />
              New subscription
            </Button>
          </>
        }
      />

      <StatusTabs<Tab>
        label="Subscription status"
        active={tab}
        onChange={setTab}
        tabs={[
          { value: "ALL", label: "All", count: rows.length },
          { value: "ACTIVE", label: "Active", count: count("ACTIVE") },
          { value: "PENDING", label: "Waiting for payment", count: count("PENDING") },
          { value: "GRACE", label: "Payment failed", count: count("GRACE") },
          { value: "SUSPENDED", label: "Suspended", count: count("SUSPENDED") },
          { value: "CANCELLED", label: "Cancelled", count: count("CANCELLED") },
        ]}
      />

      <div className={`${SURFACE} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>Customer</th>
                <th className={TH}>Device</th>
                <th className={TH}>Plan</th>
                <th className={`${TH} text-right`}>Cameras</th>
                <th className={`${TH} text-right`}>Monthly (with GST)</th>
                <th className={TH}>Status</th>
                <th className={TH}>Renews</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {visible.length === 0 ? (
                <EmptyTableRow
                  colSpan={7}
                  icon={CreditCard}
                  title={search || tab !== "ALL" ? "No matching subscriptions" : "No subscriptions yet"}
                  hint={search || tab !== "ALL" ? "Try another filter." : "Create one for a device that is assigned to a customer."}
                />
              ) : (
                visible.map((r) => {
                  const badge = STATUS_BADGE[r.status];
                  const waiting = r.status === "PENDING" && r.replacesSubscriptionId !== null;
                  return (
                    <tr key={r.id} className="cursor-pointer hover:bg-muted/30" onClick={() => setOpenId(r.id)}>
                      <td className="px-4 py-3 font-medium text-foreground">{r.businessAccount.name}</td>
                      <td className="px-4 py-3 font-mono">{r.deviceId}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.planPrice.plan.name}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{r.cameraCount}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatRupees(r.cameraCount * r.planPrice.grossPricePerCameraPaise)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Badge variant={badge.variant} className="px-1.5 py-0 text-[10px]">
                            {waiting ? "Camera change waiting" : badge.label}
                          </Badge>
                          {r.cancelAtCycleEnd && r.status !== "CANCELLED" && (
                            <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                              Ending
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{waiting ? `Starts ${formatDate(r.startAt)}` : formatDate(r.currentPeriodEnd)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CreateSubscriptionModal open={createOpen} onOpenChange={setCreateOpen} plans={plans} onSuccess={refresh} />
      <SubscriptionDetailDialog subscriptionId={openId} onOpenChange={(open) => !open && setOpenId(null)} onChanged={refresh} />
    </div>
  );
}
