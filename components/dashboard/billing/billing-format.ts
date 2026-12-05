import type { SubscriptionStatus } from "@/lib/types";

/** Whole paise to a rupee string, e.g. 100000 -> "₹1,000". Prices are WITHOUT GST. */
export function formatRupees(paise: number): string {
  const rupees = paise / 100;
  return `₹${rupees.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

const DATE = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });
const DATE_TIME = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export const formatDate = (iso: string | null | undefined) => (iso ? DATE.format(new Date(iso)) : "—");
export const formatDateTime = (iso: string | null | undefined) => (iso ? DATE_TIME.format(new Date(iso)) : "—");

export const STATUS_BADGE: Record<SubscriptionStatus, { label: string; variant: "success" | "warning" | "destructive" | "secondary" | "info" }> = {
  PENDING: { label: "Waiting for payment", variant: "info" },
  ACTIVE: { label: "Active", variant: "success" },
  GRACE: { label: "Payment failed, retrying", variant: "warning" },
  SUSPENDED: { label: "Suspended", variant: "destructive" },
  CANCELLED: { label: "Cancelled", variant: "secondary" },
};

/** Plain-English names for the history rows. */
export const EVENT_LABEL: Record<string, string> = {
  CREATED: "Created",
  STATUS_CHANGED: "Status changed",
  CAMERAS_CHANGED: "Cameras changed",
  CAMERAS_CHANGE_SCHEDULED: "Camera change scheduled",
  CAMERAS_CHANGE_UNDONE: "Camera change withdrawn",
  CANCEL_REQUESTED: "Cancel requested",
  DEVICE_REPLACED: "Device replaced (RMA)",
  RENEWED: "Renewed",
};

/** GST on top of a base amount, rounded to the paisa the same way the backend does it. */
export const gstOn = (basePaise: number, ratePercent: number) => Math.round((basePaise * ratePercent) / 100);

/** "₹1,000 + 18% GST = ₹1,180" for one price row. Old prices (0% GST) read "₹1,000, no GST". */
export function describePrice(p: { pricePerCameraPaise: number; gstRatePercent: number; grossPricePerCameraPaise: number }): string {
  return p.gstRatePercent > 0
    ? `${formatRupees(p.pricePerCameraPaise)} + ${p.gstRatePercent}% GST = ${formatRupees(p.grossPricePerCameraPaise)}`
    : `${formatRupees(p.pricePerCameraPaise)}, no GST`;
}
