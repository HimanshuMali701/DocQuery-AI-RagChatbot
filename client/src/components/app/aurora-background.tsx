import type { ReactNode } from "react";

export function AuroraBackground({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-4 py-12">
      <div
        className="pointer-events-none absolute -top-40 -left-32 size-[520px] rounded-full opacity-30 blur-[120px]"
        style={{ background: "var(--primary)", animation: "aurora-drift 16s ease-in-out infinite" }}
      />
      <div
        className="pointer-events-none absolute -right-32 -bottom-40 size-[560px] rounded-full opacity-25 blur-[130px]"
        style={{
          background: "var(--violet)",
          animation: "aurora-drift 20s ease-in-out infinite reverse",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(var(--foreground) 1px, transparent 1px), linear-gradient(90deg, var(--foreground) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse at center, black, transparent 72%)",
        }}
      />
      <div className="relative z-10 w-full max-w-[420px]">{children}</div>
    </div>
  );
}
