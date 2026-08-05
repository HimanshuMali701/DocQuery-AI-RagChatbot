import { createFileRoute } from "@tanstack/react-router";
import { motion } from "motion/react";
import { Bell, Info, Monitor, Moon, Shield, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useApp, type ThemeMode } from "@/context/app-context";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_workspace/settings")({
  head: () => ({
    meta: [
      { title: "Settings — DocQuery AI" },
      {
        name: "description",
        content: "Configure DocQuery AI appearance, notifications, security and workspace defaults.",
      },
      { property: "og:title", content: "Settings — DocQuery AI" },
      { property: "og:description", content: "Appearance, notifications, security and defaults." },
    ],
  }),
  component: SettingsPage,
});

const themes: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "dark", label: "Dark", icon: Moon },
  { value: "light", label: "Light", icon: Sun },
  { value: "system", label: "System", icon: Monitor },
];

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Sun;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
        <Icon className="size-4 text-muted-foreground" strokeWidth={1.7} />
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function SettingsPage() {
  const { theme, setTheme } = useApp();

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-8 lg:py-14">
      <motion.header
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          Preferences for this workspace and device.
        </p>
      </motion.header>

      <div className="mt-8 space-y-4">
        <Section title="Appearance" icon={Sun}>
          <div className="grid gap-3 sm:grid-cols-3">
            {themes.map((t) => (
              <button
                key={t.value}
                onClick={() => setTheme(t.value)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm transition-colors",
                  theme === t.value
                    ? "border-primary/50 bg-primary/5 text-foreground"
                    : "border-border text-muted-foreground hover:bg-muted/50",
                )}
              >
                <t.icon className="size-4" strokeWidth={1.7} />
                {t.label}
              </button>
            ))}
          </div>
        </Section>

        {/* <Section title="Notifications" icon={Bell}>
          <div className="divide-y divide-border">
            {[
              { label: "Indexing complete", desc: "Notify when a document finishes embedding" },
              { label: "Weekly digest", desc: "A summary of your conversations every Monday" },
              { label: "Product updates", desc: "Occasional news about new features" },
            ].map((row, i) => (
              <div key={row.label} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{row.desc}</p>
                </div>
                <Switch defaultChecked={i === 0} />
              </div>
            ))}
          </div>
        </Section> */}

        {/* <Section title="Security" icon={Shield}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm">Two-factor authentication</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Handled by your organisation's identity provider.
              </p>
            </div>
            <Button variant="outline" size="sm">
              Manage
            </Button>
          </div>
        </Section> */}

        <Section title="About" icon={Info}>
          <p className="text-sm text-muted-foreground">
            DocQuery AI v1.0.0 — retrieval-augmented document chat.
          </p>
        </Section>
      </div>
    </div>
  );
}
