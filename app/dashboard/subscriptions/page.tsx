import { Suspense } from "react";
import { getBillingPlansAction, getSubscriptionsAction } from "@/lib/actions/billing.actions";
import { SubscriptionsPageClient } from "@/components/dashboard/billing/subscriptions-page-client";
import { ListPageSkeleton } from "@/components/dashboard/page-skeletons";

export default function SubscriptionsPage({ searchParams }: { searchParams: Promise<{ q?: string; tab?: string; new?: string }> }) {
  return (
    <Suspense fallback={<ListPageSkeleton />}>
      <SubscriptionsPageData searchParams={searchParams} />
    </Suspense>
  );
}

async function SubscriptionsPageData({ searchParams }: { searchParams: Promise<{ q?: string; tab?: string; new?: string }> }) {
  // ?q= pre-fills the search box (the Plans page links here for one plan); ?tab= opens a status (the Home inbox uses it);
  // ?new=1 opens the create form (from search or a customer's setup checklist).
  const [{ q, tab, new: create }, subs, plans] = await Promise.all([searchParams, getSubscriptionsAction({ limit: 200 }), getBillingPlansAction()]);
  return (
    <SubscriptionsPageClient
      initialRows={subs.success && subs.data ? subs.data : []}
      plans={plans.success && plans.data ? plans.data : []}
      initialSearch={typeof q === "string" ? q.slice(0, 80) : ""}
      initialTab={typeof tab === "string" ? tab : undefined}
      initialCreate={create === "1"}
    />
  );
}
