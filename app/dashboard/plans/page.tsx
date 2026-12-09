import { Suspense } from "react";
import { getBillingFeaturesAction, getBillingPlansAction, getSubscriptionsAction } from "@/lib/actions/billing.actions";
import { getDeviceModels } from "@/lib/data/reference-data";
import { PlansPageClient } from "@/components/dashboard/billing/plans-page-client";
import { ListPageSkeleton } from "@/components/dashboard/page-skeletons";

export default function PlansPage() {
  return (
    <Suspense fallback={<ListPageSkeleton />}>
      <PlansPageData />
    </Suspense>
  );
}

async function PlansPageData() {
  const [plans, features, models, subs] = await Promise.all([getBillingPlansAction(), getBillingFeaturesAction(), getDeviceModels(), getSubscriptionsAction({ limit: 200 })]);
  return (
    <PlansPageClient
      initialPlans={plans.success && plans.data ? plans.data : []}
      initialFeatures={features.success && features.data ? features.data : []}
      models={models.success && models.data ? models.data : []}
      subscriptions={subs.success && subs.data ? subs.data : []}
    />
  );
}
