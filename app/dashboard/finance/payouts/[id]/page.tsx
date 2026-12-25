import { Suspense } from "react";
import { getPayoutAction } from "@/lib/actions/finance.actions";
import { PayoutDetailClient } from "@/components/dashboard/finance/payout-detail-client";
import { DetailPageSkeleton } from "@/components/dashboard/page-skeletons";

export default function PayoutDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<DetailPageSkeleton />}>
      <PayoutDetailData params={params} />
    </Suspense>
  );
}

async function PayoutDetailData({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getPayoutAction(id);
  if (!res.success || !res.data) return <p className="text-xs text-muted-foreground">{res.error || "Could not load this settlement statement."}</p>;
  return <PayoutDetailClient initial={res.data} />;
}
