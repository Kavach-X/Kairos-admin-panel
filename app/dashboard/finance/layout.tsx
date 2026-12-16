// Finance pages are reached from the sidebar (Billing, Vendor payouts, Settings), so there is no second tab bar here.
export default function FinanceLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
