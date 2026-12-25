import { Suspense } from "react";
import { getCustomerByIdAction } from "@/lib/actions/customer.actions";
import { getAccountBillingDetailsAction, getSubscriptionsAction } from "@/lib/actions/billing.actions";
import { CustomerDetailClient } from "@/components/dashboard/customers/customer-detail-client";
import { CustomerDetailSkeleton } from "@/components/dashboard/page-skeletons";

export default function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<CustomerDetailSkeleton />}>
      <CustomerDetailPageData params={params} />
    </Suspense>
  );
}

async function CustomerDetailPageData({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [res, billing, subs] = await Promise.all([getCustomerByIdAction(id), getAccountBillingDetailsAction(id), getSubscriptionsAction({ businessAccountId: id, limit: 100 })]);
  const initial = {
    // For the setup checklist; null when it could not be loaded (then the checklist is not shown)
    setup: billing.success && subs.success ? { hasBilling: !!billing.data, subscriptions: subs.data ?? [] } : null,
    customer: res.success && res.data ? res.data : null,
    error: res.success && res.data ? null : res.error || "Customer account not found",
  };
  return <CustomerDetailClient key={id} initial={initial} />;
}
