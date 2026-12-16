"use client";

import * as React from "react";
import { Banknote } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { PayoutStatementRow, WithdrawalRow } from "@/lib/finance-types";
import { SectionCard } from "./finance-ui";
import { paymentRows } from "./payment-rows";
import { VendorPaymentsTable } from "./vendor-payments-table";

/** The payments to one vendor, one row per month, from commission invoice to the bank. Shared by the Finance vendor page and the vendor profile. */
export function VendorMoneyTab({ statements, withdrawals, onSettle }: { statements: PayoutStatementRow[]; withdrawals: WithdrawalRow[]; onSettle?: () => void }) {
  const rows = React.useMemo(() => paymentRows(statements, withdrawals), [statements, withdrawals]);
  return (
    <SectionCard
      title="Payments to this vendor"
      subtitle="Each month the released commission is settled into one commission invoice. The vendor then asks to withdraw it, you approve it and pay it from the bank. One row is one month."
      actions={
        onSettle && (
          <Button size="sm" variant="outline" onClick={onSettle} className="h-8 gap-1.5 text-xs font-normal">
            <Banknote className="size-3.5" />
            Settle now
          </Button>
        )
      }
    >
      <VendorPaymentsTable rows={rows} showVendor={false} emptyHint="The first one appears on the 1st of the month after commission is released, or use Settle now." />
    </SectionCard>
  );
}
