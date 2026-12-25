import * as React from "react";

/**
 * A small, safe Markdown reader for the commission terms text: headings, bullet and numbered lists, paragraphs, **bold** and `code`.
 * It builds React elements (never raw HTML), so nothing in the text can run as a script.
 */
function inline(text: string, keyPrefix: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={`${keyPrefix}${i}`}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={`${keyPrefix}${i}`} className="rounded bg-muted px-1 font-mono text-[12px]">{part.slice(1, -1)}</code>;
    return <React.Fragment key={`${keyPrefix}${i}`}>{part}</React.Fragment>;
  });
}

export function MarkdownLite({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const out: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    out.push(
      <Tag key={`l${out.length}`} className={`my-2 space-y-1 pl-5 ${list.ordered ? "list-decimal" : "list-disc"}`}>
        {list.items.map((it, i) => (
          <li key={i}>{inline(it, `li${out.length}-${i}-`)}</li>
        ))}
      </Tag>
    );
    list = null;
  };
  lines.forEach((raw, idx) => {
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      const ordered = !!numbered;
      if (list && list.ordered !== ordered) flush();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? numbered)![1]);
      return;
    }
    flush();
    if (!line.trim()) return;
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      const cls = h[1].length === 1 ? "mt-4 mb-1 text-base font-semibold" : h[1].length === 2 ? "mt-4 mb-1 text-sm font-semibold" : "mt-3 mb-1 text-sm font-medium";
      out.push(
        <p key={`h${idx}`} className={`${cls} text-foreground`}>
          {inline(h[2], `h${idx}-`)}
        </p>
      );
      return;
    }
    if (/^---+$/.test(line.trim())) {
      out.push(<hr key={`r${idx}`} className="my-3 border-border/50" />);
      return;
    }
    out.push(
      <p key={`p${idx}`} className="my-1.5">
        {inline(line, `p${idx}-`)}
      </p>
    );
  });
  flush();
  return <div className="text-xs leading-relaxed text-foreground">{out}</div>;
}
