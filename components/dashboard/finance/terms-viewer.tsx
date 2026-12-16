"use client";

import * as React from "react";
import { Loader2 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getTermsVersionAction } from "@/lib/actions/finance.actions";
import type { TermsVersionDetail } from "@/lib/finance-types";
import { ErrorBox, formatDate } from "./finance-ui";
import { MarkdownLite } from "./markdown-lite";

/** Read-only view of one published version: the exact text vendors accept, and who has and has not accepted it. */
export function TermsViewer({ version, onClose, onUseAsStart }: { version: string | null; onClose: () => void; onUseAsStart: (detail: TermsVersionDetail) => void }) {
  return (
    <Dialog open={version !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl">{version && <Body key={version} version={version} onClose={onClose} onUseAsStart={onUseAsStart} />}</DialogContent>
    </Dialog>
  );
}

function Body({ version, onClose, onUseAsStart }: { version: string; onClose: () => void; onUseAsStart: (d: TermsVersionDetail) => void }) {
  const [detail, setDetail] = React.useState<TermsVersionDetail | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    getTermsVersionAction(version).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) setDetail(res.data);
      else setError(res.error || "Could not load the terms");
    });
    return () => {
      cancelled = true;
    };
  }, [version]);

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          Commission terms, version <span className="font-mono">{version}</span>
          {detail?.isCurrent && <Badge variant="success" className="px-1.5 py-0 text-[11px]">Current</Badge>}
        </DialogTitle>
        <DialogDescription>{detail ? `Published ${formatDate(detail.publishedAt)}. This is exactly what vendors accept. It cannot be edited.` : "Loading..."}</DialogDescription>
      </DialogHeader>
      <ErrorBox message={error} />
      {!detail && !error && (
        <div className="flex h-48 items-center justify-center text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
        </div>
      )}
      {detail && (
        <div className="grid gap-4 md:grid-cols-[1fr_14rem]">
          <div className="max-h-[26rem] overflow-y-auto rounded-md border border-border/50 bg-muted/10 p-4">
            <MarkdownLite text={detail.bodyMarkdown} />
          </div>
          <div className="space-y-3 text-xs">
            <div>
              <p className="mb-1 font-medium text-foreground">
                Accepted ({detail.acceptedBy.length} of {detail.acceptedBy.length + detail.notAcceptedBy.length})
              </p>
              {detail.acceptedBy.length === 0 ? (
                <p className="text-muted-foreground">No vendor yet.</p>
              ) : (
                <ul className="space-y-1">
                  {detail.acceptedBy.map((a) => (
                    <li key={a.vendorAccountId} className="flex justify-between gap-2">
                      <span className="truncate text-foreground">{a.vendorName}</span>
                      <span className="shrink-0 text-muted-foreground">{formatDate(a.acceptedAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {detail.notAcceptedBy.length > 0 && (
              <div>
                <p className="mb-1 font-medium text-foreground">Not accepted ({detail.notAcceptedBy.length})</p>
                <ul className="space-y-1 text-muted-foreground">
                  {detail.notAcceptedBy.map((v) => (
                    <li key={v.vendorAccountId} className="truncate">
                      {v.vendorName}
                    </li>
                  ))}
                </ul>
                {detail.isCurrent && <p className="mt-1 text-[12px] text-muted-foreground">A new deal cannot be approved for these vendors until they accept.</p>}
              </div>
            )}
          </div>
        </div>
      )}
      <DialogFooter>
        <Button variant="outline" size="sm" onClick={onClose} className="h-8 text-xs font-normal">
          Close
        </Button>
        {detail && (
          <Button size="sm" onClick={() => onUseAsStart(detail)} className="h-8 text-xs font-normal">
            Start a new version from this text
          </Button>
        )}
      </DialogFooter>
    </>
  );
}
