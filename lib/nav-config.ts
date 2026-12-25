import {
  Activity,
  Banknote,
  Building2,
  ChartColumn,
  Cpu,
  CreditCard,
  FilePlus2,
  HandCoins,
  HardDrive,
  Home,
  Landmark,
  Layers,
  Receipt,
  SlidersHorizontal,
  Store,
  Ticket,
  User,
  Users,
  type LucideIcon,
} from "@/components/icons";

/**
 * The ONE map of the admin panel. The sidebar, the page title in the header and the Ctrl+K search all read it,
 * so a page has the same name everywhere. Grouped by what the admin is doing, money in before money out.
 */

export type NavCountKey = "vendorsPending" | "ticketsOpen" | "withdrawalsPending" | "invoicesUnpaid";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Other paths that belong to this item (old URLs, detail pages). */
  also?: string[];
  /** A live count shown next to the item when above zero (things waiting on an admin). */
  count?: NavCountKey;
  /** Words people may type in search for this page. */
  keywords?: string;
  /** The page is shown to people who hold at least one of these permissions (a SUPER_ADMIN holds all). Empty = everyone. */
  perms?: string[];
}

export interface NavGroup {
  group: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    group: "",
    items: [{ label: "Home", href: "/dashboard", icon: Home, keywords: "inbox overview to do pending approvals" }],
  },
  {
    group: "Monitoring",
    items: [
      { label: "Events", perms: ["EVENT_VIEW", "ANALYTICS_VIEW"], href: "/dashboard/activity", icon: Activity, keywords: "alerts detections incidents review" },
      { label: "Analytics", perms: ["ANALYTICS_VIEW"], href: "/dashboard/analytics", icon: ChartColumn, keywords: "charts stats trends ai" },
    ],
  },
  {
    group: "Accounts",
    items: [
      { label: "Customers", perms: ["CUSTOMER_VIEW"], href: "/dashboard/customers", icon: Building2, keywords: "clients sites" },
      { label: "Vendors", perms: ["VENDOR_VIEW"], href: "/dashboard/vendors", icon: Store, count: "vendorsPending", keywords: "partners installers kyc approvals" },
      { label: "Team", perms: ["MEMBER_INVITE", "MEMBER_MANAGE", "ROLE_MANAGE"], href: "/dashboard/team", icon: Users, also: ["/dashboard/users"], keywords: "admins staff users members" },
    ],
  },
  {
    group: "Hardware",
    items: [
      { label: "Devices", perms: ["DEVICE_VIEW"], href: "/dashboard/devices", icon: HardDrive, keywords: "edgebox fleet inventory register ship" },
      { label: "Device models", perms: ["DEVICE_MODEL_MANAGE", "DEVICE_VIEW"], href: "/dashboard/device-models", icon: Cpu, also: ["/dashboard/devices/models"], keywords: "catalog hardware" },
    ],
  },
  {
    group: "Billing",
    items: [
      { label: "Money overview", perms: ["FINANCE_VIEW"], href: "/dashboard/finance", icon: Landmark, keywords: "finance revenue dashboard" },
      { label: "Subscriptions", perms: ["SUBSCRIPTION_VIEW"], href: "/dashboard/subscriptions", icon: CreditCard, keywords: "razorpay recurring cameras" },
      { label: "Customer invoices", perms: ["INVOICE_VIEW"], href: "/dashboard/finance/invoices", icon: Receipt, keywords: "tax invoice gst subscription payments" },
      { label: "Manual invoices", perms: ["MANUAL_INVOICE_CREATE", "MANUAL_INVOICE_VIEW_ALL", "MANUAL_INVOICE_VIEW_OWN"], href: "/dashboard/finance/manual-invoices", icon: FilePlus2, count: "invoicesUnpaid", keywords: "hardware sale deposit one-time unpaid" },
    ],
  },
  {
    group: "Vendor payouts",
    items: [
      { label: "Commission & deals", perms: ["VENDOR_EARNINGS_VIEW", "VENDOR_DEAL_MANAGE"], href: "/dashboard/finance/vendors", icon: HandCoins, keywords: "commission referral bonus deal" },
      {
        label: "Payments & withdrawals", perms: ["WITHDRAWAL_VIEW"],
        href: "/dashboard/finance/payouts",
        icon: Banknote,
        also: ["/dashboard/finance/settlements", "/dashboard/finance/withdrawals"],
        count: "withdrawalsPending",
        keywords: "settlement statement withdrawal approve pay tds",
      },
    ],
  },
  {
    group: "Support",
    items: [{ label: "Tickets", perms: ["TICKET_VIEW"], href: "/dashboard/tickets", icon: Ticket, count: "ticketsOpen", keywords: "support rma repair" }],
  },
  {
    group: "Settings",
    items: [
      { label: "Plans & pricing", perms: ["PLAN_VIEW"], href: "/dashboard/plans", icon: Layers, keywords: "plans pricing price features per camera" },
      { label: "Finance settings", perms: ["FINANCE_VIEW"], href: "/dashboard/finance/settings", icon: SlidersHorizontal, keywords: "gst tds company invoice prefix terms" },
      { label: "My account", href: "/dashboard/account", icon: User, keywords: "profile password" },
    ],
  },
];

const ALL = NAV.flatMap((g) => g.items.map((item) => ({ ...item, group: g.group })));

/** The nav item a path belongs to: the longest matching href (so /finance/invoices wins over /finance). */
export function findNavItem(pathname: string | null) {
  const path = pathname ?? "";
  let best: (typeof ALL)[number] | null = null;
  let bestLen = -1;
  for (const item of ALL) {
    for (const base of [item.href, ...(item.also ?? [])]) {
      const hit = base === "/dashboard" ? path === "/dashboard" : path === base || path.startsWith(`${base}/`);
      if (hit && base.length > bestLen) {
        best = item;
        bestLen = base.length;
      }
    }
  }
  return best;
}

/** Header breadcrumb: the section, the page (a link back to its list on a detail page), and "Details" on a detail page. */
export function pageTrail(pathname: string | null): Array<{ label: string; href?: string }> {
  const item = findNavItem(pathname);
  if (!item) return [{ label: "Home", href: "/dashboard" }];
  const trail: Array<{ label: string; href?: string }> = item.group ? [{ label: item.group }, { label: item.label, href: item.href }] : [{ label: item.label, href: item.href }];
  const path = pathname ?? "";
  const base = [item.href, ...(item.also ?? [])].find((b) => path.startsWith(b)) ?? item.href;
  if (path.length > base.length + 1 && item.href !== "/dashboard") trail.push({ label: "Details" });
  return trail;
}

export const NAV_ITEMS_FLAT = ALL;
