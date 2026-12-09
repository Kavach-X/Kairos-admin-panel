import { Suspense } from "react";
import { FinanceNav } from "@/components/dashboard/finance/finance-nav";

// No await here. The tab bar reads the URL, so it sits behind Suspense (the panel's rule); the page itself streams its own data.
export default function FinanceLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <Suspense fallback={<div className="mb-5 h-9 shadow-[inset_0_-1px_0_var(--border)]" />}>
        <FinanceNav />
      </Suspense>
      {children}
    </div>
  );
}
