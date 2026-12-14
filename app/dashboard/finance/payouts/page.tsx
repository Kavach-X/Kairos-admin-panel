import { redirect } from "next/navigation";

// "Payouts" was split into Settlements and Withdrawals. Old bookmarks and links land on the screen to work from.
export default function PayoutsRedirect() {
  redirect("/dashboard/finance/withdrawals");
}
