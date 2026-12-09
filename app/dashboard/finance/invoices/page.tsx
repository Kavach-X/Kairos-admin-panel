import { Suspense } from "react";
import { getInvoicesAction } from "@/lib/actions/finance.actions";
import { FinanceDocumentsClient } from "@/components/dashboard/finance/finance-documents-client";
import { ListPageSkeleton } from "@/components/dashboard/page-skeletons";

export default function FinanceInvoicesPage() {
  return (
    <Suspense fallback={<ListPageSkeleton />}>
      <FinanceInvoicesData />
    </Suspense>
  );
}

async function FinanceInvoicesData() {
  const invoices = await getInvoicesAction({ limit: 100 });
  return <FinanceDocumentsClient invoices={invoices.success && invoices.data ? invoices.data.items : []} />;
}
