import { Suspense } from "react";
import { redirect } from "next/navigation";

// A vendor has one page now: the profile, with commission, deal, bank, tax and payouts under its "Commission & payouts" tab.
// The params are runtime data, so the redirect sits behind Suspense (cache components).
export default function MovedToVendorProfile({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <Go params={params} />
    </Suspense>
  );
}

async function Go({ params }: { params: Promise<{ id: string }> }): Promise<null> {
  const { id } = await params;
  redirect(`/dashboard/vendors/${encodeURIComponent(id)}?tab=money`);
}
