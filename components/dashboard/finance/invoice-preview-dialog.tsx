"use client";

import { getInvoiceHtmlAction, getManualInvoiceHtmlAction } from "@/lib/actions/finance.actions";
import { DocumentViewer } from "./document-frame";

export type InvoiceRef = { id: string; number: string; manual?: boolean };

/** A customer or manual invoice, shown as it prints. */
export function InvoicePreviewDialog({ open, onClose }: { open: InvoiceRef | null; onClose: () => void }) {
  if (!open) return null;
  return (
    <DocumentViewer
      key={open.id}
      title={open.number}
      subtitle={open.manual ? "The invoice as the customer or vendor receives it." : "The tax invoice as the customer receives it."}
      load={() => (open.manual ? getManualInvoiceHtmlAction(open.id) : getInvoiceHtmlAction(open.id))}
      onClose={onClose}
    />
  );
}
