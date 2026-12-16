import { Suspense } from "react";
import { getManualInvoicesAction } from "@/lib/actions/finance.actions";
import { ManualInvoicesClient } from "@/components/dashboard/finance/manual-invoices-client";
import { ListPageSkeleton } from "@/components/dashboard/page-skeletons";

export default function ManualInvoicesPage() {
  return (
    <Suspense fallback={<ListPageSkeleton />}>
      <ManualInvoicesData />
    </Suspense>
  );
}

async function ManualInvoicesData() {
  const res = await getManualInvoicesAction({ limit: 200 });
  return <ManualInvoicesClient invoices={res.success && res.data ? res.data.items : []} loadFailed={!res.success} />;
}
