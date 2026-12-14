"use client";

import * as React from "react";
import { Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getInvoiceHtmlAction } from "@/lib/actions/finance.actions";
import { ErrorBox } from "./finance-ui";

export type InvoiceRef = { id: string; number: string };

/** The printable page the backend builds, shown as it will print. The text is escaped by the backend. */
export function InvoicePreviewDialog({ open, onClose }: { open: InvoiceRef | null; onClose: () => void }) {
  return (
    <Dialog open={open !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl">
        {/* keyed by the invoice, so opening another one starts clean */}
        {open && <InvoiceBody key={open.id} doc={open} />}
      </DialogContent>
    </Dialog>
  );
}

function InvoiceBody({ doc }: { doc: InvoiceRef }) {
  const [html, setHtml] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const frame = React.useRef<HTMLIFrameElement>(null);

  React.useEffect(() => {
    let cancelled = false;
    getInvoiceHtmlAction(doc.id).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) setHtml(res.data);
      else setError(res.error || "Could not load the invoice");
    });
    return () => {
      cancelled = true;
    };
  }, [doc]);

  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-mono text-sm">{doc.number}</DialogTitle>
        <DialogDescription>Tax invoice as the customer receives it.</DialogDescription>
      </DialogHeader>
      <ErrorBox message={error} />
      {!html && !error && (
        <div className="flex h-64 items-center justify-center text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
        </div>
      )}
      {html && (
        <>
          <iframe ref={frame} title={doc.number} srcDoc={html} sandbox="allow-same-origin allow-modals" className="h-[28rem] w-full rounded-md border border-border/50 bg-white" />
          <div className="flex justify-end">
            <Button size="sm" variant="outline" onClick={() => frame.current?.contentWindow?.print()} className="h-8 gap-1.5 text-xs font-normal">
              <Printer className="size-3.5" />
              Print or save as PDF
            </Button>
          </div>
        </>
      )}
    </>
  );
}
