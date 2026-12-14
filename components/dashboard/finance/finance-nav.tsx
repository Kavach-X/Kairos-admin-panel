"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Banknote, CalendarCheck, HandCoins, Landmark, Receipt, SlidersHorizontal } from "lucide-react";

const TABS = [
  { href: "/dashboard/finance", label: "Overview", icon: Landmark, match: (p: string) => p === "/dashboard/finance" },
  // Money comes in from customers, is earned by vendors, is settled monthly, then withdrawn. The tabs follow that order.
  { href: "/dashboard/finance/invoices", label: "Customer invoices", icon: Receipt, match: (p: string) => p.startsWith("/dashboard/finance/invoices") },
  { href: "/dashboard/finance/vendors", label: "Vendors", icon: HandCoins, match: (p: string) => p.startsWith("/dashboard/finance/vendors") },
  {
    href: "/dashboard/finance/settlements",
    label: "Settlements",
    icon: CalendarCheck,
    match: (p: string) => p.startsWith("/dashboard/finance/settlements") || (p.startsWith("/dashboard/finance/payouts") && !p.startsWith("/dashboard/finance/payouts/withdrawals")),
  },
  { href: "/dashboard/finance/withdrawals", label: "Withdrawals", icon: Banknote, match: (p: string) => p.startsWith("/dashboard/finance/withdrawals") || p.startsWith("/dashboard/finance/payouts/withdrawals") },
  { href: "/dashboard/finance/settings", label: "Settings", icon: SlidersHorizontal, match: (p: string) => p.startsWith("/dashboard/finance/settings") },
];

/** The tab bar shared by every Finance page, so the section reads as one place instead of four separate links. */
export function FinanceNav() {
  const path = usePathname() ?? "";
  return (
    <nav aria-label="Finance sections" className="mb-5 flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--border)] [scrollbar-width:none]">
      {TABS.map((t) => {
        const active = t.match(path);
        const Icon = t.icon;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-xs transition-colors ${
              active ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="size-3.5" />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
