import { Suspense } from "react";
import { getBillingPlansAction, getSubscriptionsAction } from "@/lib/actions/billing.actions";
import { SubscriptionsPageClient } from "@/components/dashboard/billing/subscriptions-page-client";
import { ListPageSkeleton } from "@/components/dashboard/page-skeletons";

export default function SubscriptionsPage() {
  return (
    <Suspense fallback={<ListPageSkeleton />}>
      <SubscriptionsPageData />
    </Suspense>
  );
}

async function SubscriptionsPageData() {
  const [subs, plans] = await Promise.all([getSubscriptionsAction({ limit: 200 }), getBillingPlansAction()]);
  return (
    <SubscriptionsPageClient
      initialRows={subs.success && subs.data ? subs.data : []}
      plans={plans.success && plans.data ? plans.data : []}
    />
  );
}
