import { redirect } from "next/navigation";

// Settlements and withdrawals are one list now: Vendor payments.
export default function MovedToVendorPayments() {
  redirect("/dashboard/finance/payouts");
}
