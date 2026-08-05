import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative grid size-8 shrink-0 place-items-center rounded-[10px] overflow-hidden",
        className,
      )}
      style={{ background: "var(--gradient-brand)" }}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="size-4.5" fill="none">
        <path
          d="M6 3.6h7.2L18.4 8.8V20.4H6z"
          stroke="var(--primary-foreground)"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M13 3.8v5.2h5.2" stroke="var(--primary-foreground)" strokeWidth="1.6" />
        <circle cx="11" cy="14" r="2.8" stroke="var(--primary-foreground)" strokeWidth="1.6" />
        <path
          d="m13.2 16.2 2.4 2.4"
          stroke="var(--primary-foreground)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function BrandWordmark({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <BrandMark />
      {!collapsed && (
        <span className="truncate text-[15px] font-semibold tracking-tight">
          DocQuery <span className="text-gradient">AI</span>
        </span>
      )}
    </div>
  );
}
