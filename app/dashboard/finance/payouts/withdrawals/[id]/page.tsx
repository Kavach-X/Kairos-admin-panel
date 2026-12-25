import { Suspense } from "react";
import { getWithdrawalAction } from "@/lib/actions/finance.actions";
import { WithdrawalDetailClient } from "@/components/dashboard/finance/withdrawal-detail-client";
import { DetailPageSkeleton } from "@/components/dashboard/page-skeletons";

export default function WithdrawalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<DetailPageSkeleton />}>
      <WithdrawalDetailData params={params} />
    </Suspense>
  );
}

async function WithdrawalDetailData({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getWithdrawalAction(id);
  if (!res.success || !res.data) return <p className="text-xs text-muted-foreground">{res.error || "Could not load this withdrawal."}</p>;
  return <WithdrawalDetailClient initial={res.data} />;
}
