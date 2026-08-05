import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, CloudUpload, FileUp } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { DocumentFile } from "@/types";
import { api } from "@/services/api";

export function UploadArea({
  conversationId,
  onUploaded,
  onFileSelect,
  compact = false,
}: {
  conversationId?: number;
  onUploaded?: (docs: DocumentFile[]) => void;
  onFileSelect?: (files: File[]) => void;
  compact?: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (fileList: FileList | null) => {
    const files = Array.from(fileList ?? []);
    if (files.length === 0) return;

    // Filter to PDFs only
    const pdfs = files.filter((f) => f.name.toLowerCase().endsWith(".pdf"));
    if (pdfs.length !== files.length) {
      toast.error("Only PDF files are supported");
    }
    if (pdfs.length === 0) return;

    if (onFileSelect) {
      onFileSelect(pdfs);
      return;
    }

    if (!conversationId) {
      toast.error("No active conversation for upload");
      return;
    }

    setDone(false);
    setProgress(0);

    try {
      const data = await api.uploadDocuments(conversationId, pdfs, (progressEvent) => {
        const percentCompleted = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1));
        setProgress(percentCompleted);
      });

      setDone(true);
      toast.success("Documents uploaded and indexed successfully!");
      
      // Fetch latest list and trigger callback
      const latestDocs = await api.listDocuments(conversationId);
      onUploaded?.(latestDocs);
      
      setTimeout(() => {
        setProgress(null);
        setDone(false);
      }, 1600);
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to upload documents", {
        description: err.response?.data?.detail || err.message,
      });
      setProgress(null);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-dashed border-border-strong bg-surface/50 text-center transition-all duration-300",
        compact ? "px-6 py-8" : "px-8 py-14",
        dragging && "border-primary bg-primary/5",
      )}
      style={dragging ? { boxShadow: "var(--shadow-glow)" } : undefined}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        multiple
        className="sr-only"
        onChange={(e) => handleFiles(e.target.files)}
      />

      <AnimatePresence mode="wait">
        {progress !== null ? (
          <motion.div
            key="progress"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="mx-auto max-w-sm"
          >
            <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-muted">
              {done ? (
                <motion.span
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 320, damping: 18 }}
                >
                  <CheckCircle2 className="size-6 text-success" />
                </motion.span>
              ) : (
                <FileUp className="size-6 animate-bounce text-primary" strokeWidth={1.7} />
              )}
            </div>
            <p className="text-sm font-medium">
              {done ? "Upload & indexing complete" : "Uploading and chunking PDFs…"}
            </p>
            <Progress value={progress} className="mt-4 h-1.5" />
            <p className="mt-2 text-xs tabular-nums text-muted-foreground">{progress}%</p>
          </motion.div>
        ) : (
          <motion.div
            key="idle"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              animate={{ y: dragging ? -4 : 0 }}
              className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-muted"
            >
              <CloudUpload className="size-6 text-muted-foreground" strokeWidth={1.6} />
            </motion.div>
            <p className="text-sm font-medium tracking-tight">
              Drop PDFs here, or browse your files
            </p>
            <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-muted-foreground">
              Up to 50 MB per file. Text is extracted, chunked and embedded automatically.
            </p>
            <Button className="mt-5" size="sm" onClick={() => inputRef.current?.click()}>
              <FileUp className="size-4" /> Select PDFs
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
