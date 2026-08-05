import { Check, Copy } from "lucide-react";
import { memo, useState, type ComponentPropsWithoutRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

import { Button } from "@/components/ui/button";

function CodeBlock({ language, value }: { language: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="group/code my-4 overflow-hidden rounded-xl border border-border bg-elevated">
      <div className="flex items-center justify-between border-b border-border px-3.5 py-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          {language || "code"}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs text-muted-foreground"
          onClick={() => {
            navigator.clipboard.writeText(value);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
          }}
        >
          {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <SyntaxHighlighter
        language={language || "text"}
        style={oneDark}
        customStyle={{
          margin: 0,
          background: "transparent",
          fontSize: "13px",
          padding: "16px",
        }}
        codeTagProps={{ style: { fontFamily: "var(--font-mono)" } }}
      >
        {value.replace(/\n$/, "")}
      </SyntaxHighlighter>
    </div>
  );
}

export const Markdown = memo(function Markdown({ content }: { content: string }) {
  return (
    <div className="text-[15px] leading-[1.75] text-foreground/90">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: (p) => <h1 className="mt-6 mb-3 text-xl font-semibold tracking-tight" {...p} />,
          h2: (p) => <h2 className="mt-6 mb-3 text-lg font-semibold tracking-tight" {...p} />,
          h3: (p) => <h3 className="mt-5 mb-2 text-base font-semibold tracking-tight" {...p} />,
          p: (p) => <p className="my-3 first:mt-0 last:mb-0" {...p} />,
          ul: (p) => <ul className="my-3 list-disc space-y-1.5 pl-5 marker:text-muted-foreground" {...p} />,
          ol: (p) => <ol className="my-3 list-decimal space-y-1.5 pl-5 marker:text-muted-foreground" {...p} />,
          a: (p) => (
            <a
              className="font-medium text-primary underline-offset-4 hover:underline"
              target="_blank"
              rel="noreferrer"
              {...p}
            />
          ),
          strong: (p) => <strong className="font-semibold text-foreground" {...p} />,
          blockquote: (p) => (
            <blockquote
              className="my-4 border-l-2 border-primary/50 bg-muted/40 py-2 pl-4 text-muted-foreground italic"
              {...p}
            />
          ),
          hr: () => <hr className="my-6 border-border" />,
          img: (p) => <img className="my-4 rounded-xl border border-border" alt="" {...p} />,
          table: (p) => (
            <div className="my-4 overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm" {...p} />
            </div>
          ),
          thead: (p) => <thead className="bg-muted/60" {...p} />,
          th: (p) => (
            <th className="border-b border-border px-3.5 py-2.5 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase" {...p} />
          ),
          td: (p) => <td className="border-b border-border/60 px-3.5 py-2.5" {...p} />,
          code: ({ className, children, ...rest }: ComponentPropsWithoutRef<"code">) => {
            const match = /language-(\w+)/.exec(className ?? "");
            const text = String(children);
            if (!match && !text.includes("\n")) {
              return (
                <code
                  className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[0.85em]"
                  {...rest}
                >
                  {children}
                </code>
              );
            }
            return <CodeBlock language={match?.[1] ?? ""} value={text} />;
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});
