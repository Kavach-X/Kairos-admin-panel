"use client";

import * as React from "react";
import { Loader2, Printer } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ErrorBox } from "./finance-ui";

/** The invoice page has its own Print button for people who open it directly; inside this viewer ours is used instead. */
const HIDE_PAGE_BUTTON = "<style>.bar{display:none!important}body{background:#fff!important}.page{margin:0 auto!important}</style>";

/**
 * A large viewer for a finance document (the backend builds the printable page). The frame grows to the height of the
 * document, so a normal invoice is visible at once; only a very long one scrolls. Mounted only while open.
 */
export function DocumentViewer({ title, subtitle, load, onClose }: { title: string; subtitle: string; load: () => Promise<{ success: boolean; data?: string; error?: string }>; onClose: () => void }) {
  const [html, setHtml] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [height, setHeight] = React.useState(720);
  const frame = React.useRef<HTMLIFrameElement>(null);

  React.useEffect(() => {
    let cancelled = false;
    load().then((res) => {
      if (cancelled) return;
      if (res.success && res.data) setHtml(res.data.replace("</head>", `${HIDE_PAGE_BUTTON}</head>`));
      else setError(res.error || "Could not load the document");
    });
    return () => {
      cancelled = true;
    };
    // `load` is a fresh closure on every render of the parent; the document to load is fixed while this is mounted
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fit = () => {
    const doc = frame.current?.contentDocument;
    if (doc) setHeight(Math.max(480, doc.documentElement.scrollHeight));
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[94vh] w-[min(1000px,96vw)] max-w-5xl flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3 pr-10">
          <div className="min-w-0">
            <DialogTitle className="truncate font-mono text-sm">{title}</DialogTitle>
            <DialogDescription className="text-xs">{subtitle}</DialogDescription>
          </div>
          <Button size="sm" variant="outline" disabled={!html} onClick={() => frame.current?.contentWindow?.print()} className="h-8 shrink-0 gap-1.5 text-xs font-normal">
            <Printer className="size-3.5" />
            Print or save as PDF
          </Button>
        </div>
        <ErrorBox message={error} />
        {!html && !error && (
          <div className="flex h-64 items-center justify-center text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        )}
        {html && (
          <div className="min-h-0 flex-1 overflow-y-auto rounded-md border border-border/60 bg-white">
            <iframe ref={frame} title={title} srcDoc={html} onLoad={fit} sandbox="allow-same-origin allow-modals" style={{ height }} className="block w-full border-0 bg-white" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
