import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";

export function StatCard({
  icon: Icon,
  label,
  value,
  delta,
  index = 0,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  delta?: string;
  index?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -3 }}
      className="group relative overflow-hidden rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-border-strong"
      style={{ boxShadow: "var(--shadow-soft)" }}
    >
      <div
        className="pointer-events-none absolute inset-x-0 -top-24 h-32 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-40"
        style={{ background: "var(--gradient-brand)" }}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
          {delta && <p className="mt-1 text-xs text-success">{delta}</p>}
        </div>
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
          <Icon className="size-4.5" strokeWidth={1.7} />
        </span>
      </div>
    </motion.div>
  );
}
