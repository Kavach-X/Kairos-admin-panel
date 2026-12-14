"use client";

import * as React from "react";
import { Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getPayoutDocumentHtmlAction } from "@/lib/actions/finance.actions";
import { ErrorBox } from "./finance-ui";

/** The vendor's commission tax invoice (GST-registered vendor) or commission statement, as the vendor downloads it. Mounted only while open. */
export function CommissionDocumentDialog({ statementId, number, isInvoice, onClose }: { statementId: string; number: string; isInvoice: boolean; onClose: () => void }) {
  const [html, setHtml] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const frame = React.useRef<HTMLIFrameElement>(null);

  React.useEffect(() => {
    let cancelled = false;
    getPayoutDocumentHtmlAction(statementId).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) setHtml(res.data);
      else setError(res.error || "Could not load the document");
    });
    return () => {
      cancelled = true;
    };
  }, [statementId]);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-mono text-sm">{number}</DialogTitle>
          <DialogDescription>
            {isInvoice
              ? "The GST tax invoice prepared for the vendor. The vendor is the supplier. The vendor downloads this same page from their app."
              : "The commission statement for a vendor who is not GST-registered. It is not a tax invoice. The vendor downloads this same page from their app."}
          </DialogDescription>
        </DialogHeader>
        <ErrorBox message={error} />
        {!html && !error && (
          <div className="flex h-64 items-center justify-center text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        )}
        {html && (
          <>
            <iframe ref={frame} title={number} srcDoc={html} sandbox="allow-same-origin allow-modals" className="h-[28rem] w-full rounded-md border border-border/50 bg-white" />
            <div className="flex justify-end">
              <Button size="sm" variant="outline" onClick={() => frame.current?.contentWindow?.print()} className="h-8 gap-1.5 text-xs font-normal">
                <Printer className="size-3.5" />
                Print or save as PDF
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
