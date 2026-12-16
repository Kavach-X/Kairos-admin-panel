"use client";

import { getPayoutDocumentHtmlAction } from "@/lib/actions/finance.actions";
import { DocumentViewer } from "./document-frame";

/** The vendor's commission tax invoice (GST-registered vendor) or commission statement, as the vendor downloads it. Mounted only while open. */
export function CommissionDocumentDialog({ statementId, number, isInvoice, onClose }: { statementId: string; number: string; isInvoice: boolean; onClose: () => void }) {
  return (
    <DocumentViewer
      title={number}
      subtitle={isInvoice ? "The GST tax invoice prepared for the vendor (the vendor is the supplier). The vendor downloads this same page." : "A commission statement for a vendor who is not GST-registered. Not a tax invoice. The vendor downloads this same page."}
      load={() => getPayoutDocumentHtmlAction(statementId)}
      onClose={onClose}
    />
  );
}
