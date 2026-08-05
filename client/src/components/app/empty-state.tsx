import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface/40 px-8 py-14 text-center",
        className,
      )}
    >
      <div className="relative mb-5 grid size-14 place-items-center rounded-2xl bg-muted">
        <div
          className="absolute inset-0 rounded-2xl opacity-40 blur-xl"
          style={{ background: "var(--gradient-brand)" }}
        />
        <Icon className="relative size-6 text-muted-foreground" strokeWidth={1.6} />
      </div>
      <h3 className="text-base font-medium tracking-tight">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </motion.div>
  );
}
