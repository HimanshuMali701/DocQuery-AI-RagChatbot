import { motion } from "motion/react";
import { FileText, MoreHorizontal, RefreshCw, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { formatBytes, relativeTime } from "@/utils/format";
import type { DocumentFile, DocumentStatus } from "@/types";

const statusLabel: Record<DocumentStatus, string> = {
  processing: "Extracting text",
  embedding: "Generating embeddings",
  indexed: "Indexed",
  failed: "Failed",
};

const statusTone: Record<DocumentStatus, string> = {
  processing: "bg-warning/12 text-warning border-warning/25",
  embedding: "bg-violet/12 text-violet border-violet/25",
  indexed: "bg-success/12 text-success border-success/25",
  failed: "bg-destructive/12 text-destructive border-destructive/25",
};

export function DocumentCard({
  doc,
  onDelete,
  onReindex,
  index = 0,
}: {
  doc: DocumentFile;
  onDelete?: (id: string) => void;
  onReindex?: (id: string) => void;
  index?: number;
}) {
  const busy = doc.status === "processing" || doc.status === "embedding";

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -3 }}
      className="group rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-border-strong"
      style={{ boxShadow: "var(--shadow-soft)" }}
    >
      <div className="flex items-start gap-3.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
          <FileText className="size-5" strokeWidth={1.7} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-medium tracking-tight" title={doc.name}>
            {doc.name}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatBytes(doc.sizeBytes)} 
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
              aria-label={`Actions for ${doc.name}`}
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onSelect={() => onReindex?.(doc.id)}>
              <RefreshCw className="size-4" /> Re-index
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => onDelete?.(doc.id)}
            >
              <Trash2 className="size-4" /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Badge variant="outline" className={statusTone[doc.status]}>
          {busy && (
            <span className="mr-1 inline-block size-1.5 animate-pulse rounded-full bg-current" />
          )}
          {statusLabel[doc.status]}
        </Badge>
        <Badge variant="outline" className="text-muted-foreground">
          {} vectorised
        </Badge>
      </div>

      {busy && (
        <div className="mt-4">
          <Progress value={doc.progress} className="h-1.5" />
          <p className="mt-1.5 text-[11px] tabular-nums text-muted-foreground">
            {doc.progress}% complete
          </p>
        </div>
      )}
    </motion.article>
  );
}
