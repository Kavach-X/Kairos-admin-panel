import { Suspense } from "react";
import { getBillingPlansAction, getSubscriptionsAction } from "@/lib/actions/billing.actions";
import { SubscriptionsPageClient } from "@/components/dashboard/billing/subscriptions-page-client";
import { ListPageSkeleton } from "@/components/dashboard/page-skeletons";

export default function SubscriptionsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<ListPageSkeleton />}>
      <SubscriptionsPageData searchParams={searchParams} />
    </Suspense>
  );
}

async function SubscriptionsPageData({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  // ?q= pre-fills the search box. The Plans page links here to show the subscriptions of one plan.
  const [{ q }, subs, plans] = await Promise.all([searchParams, getSubscriptionsAction({ limit: 200 }), getBillingPlansAction()]);
  return (
    <SubscriptionsPageClient
      initialRows={subs.success && subs.data ? subs.data : []}
      plans={plans.success && plans.data ? plans.data : []}
      initialSearch={typeof q === "string" ? q.slice(0, 80) : ""}
    />
  );
}
