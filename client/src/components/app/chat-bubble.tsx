import { motion } from "motion/react";
import {
  Check,
  Copy,
  FileText,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
  Timer,
} from "lucide-react";
import { useState } from "react";

import { BrandMark } from "@/components/app/brand-mark";
import { Markdown } from "@/components/app/markdown";
import { Button } from "@/components/ui/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/types";

export function ThinkingIndicator() {
  return (
    <div className="flex gap-4">
      <BrandMark />
      <div className="flex items-center gap-2 pt-1.5">
        <span className="text-sm text-muted-foreground">Reading your documents</span>
        <span className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="size-1.5 rounded-full bg-muted-foreground"
              animate={{ opacity: [0.25, 1, 0.25], y: [0, -2, 0] }}
              transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.16 }}
            />
          ))}
        </span>
      </div>
    </div>
  );
}

export function MessageSkeleton() {
  return (
    <div className="flex gap-4">
      <BrandMark />
      <div className="flex-1 space-y-2.5 pt-1">
        <div className="shimmer h-3.5 w-2/3 rounded-full" />
        <div className="shimmer h-3.5 w-full rounded-full" />
        <div className="shimmer h-3.5 w-4/5 rounded-full" />
      </div>
    </div>
  );
}

export function ChatBubble({
  message,
  streaming = false,
  onRegenerate,
  onFeedback,
}: {
  message: ChatMessage;
  streaming?: boolean;
  onRegenerate?: () => void;
  onFeedback?: (value: "up" | "down") => void;
}) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={cn("flex gap-4", isUser && "justify-end")}
    >
      {!isUser && <BrandMark />}

      <div className={cn("min-w-0", isUser ? "max-w-[85%]" : "flex-1")}>
        {isUser ? (
          <div className="rounded-2xl rounded-tr-md bg-primary px-4 py-3 text-[15px] leading-relaxed text-primary-foreground">
            {message.content}
          </div>
        ) : (
          <>
            <Markdown content={message.content} />
            {streaming && (
              <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 bg-primary [animation:caret-blink_1s_steps(2)_infinite]" />
            )}

            {!streaming && message.citations && message.citations.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">Sources</span>
                {message.citations.map((c) => (
                  <HoverCard key={c.id} openDelay={120}>
                    <HoverCardTrigger asChild>
                      <button className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground">
                        <FileText className="size-3.5 shrink-0" />
                        <span className="max-w-[160px] truncate">{c.documentName}</span>
                        <span className="text-[10px] text-primary">p.{c.page}</span>
                      </button>
                    </HoverCardTrigger>
                    <HoverCardContent className="w-80 text-sm">
                      <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                        {c.documentName} · page {c.page}
                      </p>
                      <p className="leading-relaxed">{c.snippet}</p>
                    </HoverCardContent>
                  </HoverCard>
                ))}
              </div>
            )}

            {!streaming && (
              <div className="mt-3 flex items-center gap-1 text-muted-foreground">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-xs"
                  onClick={() => {
                    navigator.clipboard.writeText(message.content);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1600);
                  }}
                >
                  {copied ? (
                    <Check className="size-3.5 text-success" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label="Regenerate response"
                  onClick={onRegenerate}
                >
                  <RotateCcw className="size-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn("size-8", message.feedback === "up" && "text-success")}
                  aria-label="Good response"
                  onClick={() => onFeedback?.("up")}
                >
                  <ThumbsUp className="size-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn("size-8", message.feedback === "down" && "text-destructive")}
                  aria-label="Bad response"
                  onClick={() => onFeedback?.("down")}
                >
                  <ThumbsDown className="size-3.5" />
                </Button>
                {message.elapsedMs && (
                  <span className="ml-1 inline-flex items-center gap-1 text-[11px] tabular-nums">
                    <Timer className="size-3" />
                    {(message.elapsedMs / 1000).toFixed(1)}s
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </motion.div>
  );
}
