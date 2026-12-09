import type { SubscriptionRow, SubscriptionStatus } from "@/lib/types";

/** Plain sums over the subscription list the page already has. Revenue here is the monthly price BEFORE GST unless it says "gross". */
export interface PlanStat {
  planId: string;
  name: string;
  subscriptions: number;
  cameras: number;
  mrrPaise: number;
}

export function subscriptionStats(rows: SubscriptionRow[]) {
  const by: Record<SubscriptionStatus, number> = { PENDING: 0, ACTIVE: 0, GRACE: 0, SUSPENDED: 0, CANCELLED: 0 };
  let activeCameras = 0;
  let mrrPaise = 0;
  let mrrGrossPaise = 0;
  let atRiskGrossPaise = 0;
  let ending = 0;
  const plans = new Map<string, PlanStat>();
  for (const r of rows) {
    by[r.status]++;
    const base = r.cameraCount * r.planPrice.pricePerCameraPaise;
    const gross = r.cameraCount * r.planPrice.grossPricePerCameraPaise;
    if (r.status === "ACTIVE") {
      activeCameras += r.cameraCount;
      mrrPaise += base;
      mrrGrossPaise += gross;
      const p = plans.get(r.planPrice.plan.id) ?? { planId: r.planPrice.plan.id, name: r.planPrice.plan.name, subscriptions: 0, cameras: 0, mrrPaise: 0 };
      p.subscriptions++;
      p.cameras += r.cameraCount;
      p.mrrPaise += base;
      plans.set(r.planPrice.plan.id, p);
    }
    if (r.status === "GRACE" || r.status === "SUSPENDED") atRiskGrossPaise += gross;
    if (r.cancelAtCycleEnd && (r.status === "ACTIVE" || r.status === "GRACE")) ending++;
  }
  return { by, activeCameras, mrrPaise, mrrGrossPaise, atRisk: by.GRACE + by.SUSPENDED, atRiskGrossPaise, ending, byPlan: [...plans.values()].sort((a, b) => b.mrrPaise - a.mrrPaise) };
}

/** "in 3 days", "today", "2 days ago" for a renewal date, given the browser's clock. */
export function relativeDay(iso: string | null | undefined, now: number | null): string {
  if (!iso || now === null) return "";
  const days = Math.round((new Date(iso).getTime() - now) / 86_400_000);
  if (days === 0) return "today";
  return days > 0 ? `in ${days} day${days === 1 ? "" : "s"}` : `${-days} day${days === -1 ? "" : "s"} ago`;
}
