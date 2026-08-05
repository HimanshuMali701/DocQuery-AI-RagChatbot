import { createFileRoute } from "@tanstack/react-router";
import { motion } from "motion/react";
import { FileText, Globe, Info, MessagesSquare, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useApp } from "@/context/app-context";
import { formatDate } from "@/utils/format";

export const Route = createFileRoute("/_workspace/profile")({
  head: () => ({
    meta: [
      { title: "Profile — DocQuery AI" },
      {
        name: "description",
        content: "Your DocQuery AI profile: account details, usage statistics and workspace preferences.",
      },
      { property: "og:title", content: "Profile — DocQuery AI" },
      { property: "og:description", content: "Account details, usage statistics and preferences." },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, documents, conversations, theme } = useApp();
  if (!user) return null;
  const messages = conversations.reduce((s, c) => s + (c.messages?.length || 0), 0);

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-8 lg:py-14">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center rounded-3xl border border-border bg-surface p-8 text-center"
        style={{ boxShadow: "var(--shadow-soft)" }}
      >
        <span
          className="grid size-20 place-items-center rounded-full text-xl font-semibold text-primary-foreground"
          style={{ background: "var(--gradient-brand)" }}
        >
          {user.initials}
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">{user.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>
        {/* <Badge className="mt-3 border-primary/25 bg-primary/12 text-primary" variant="outline">
          {} plan · member since {formatDate(user.joinedAt)}
        </Badge> */}
        {/* <Button variant="outline" size="sm" className="mt-5">
          Edit profile
        </Button> */}
      </motion.div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          { icon: FileText, label: "Documents", value: documents.length },
          { icon: MessagesSquare, label: "Conversations", value: conversations.length },
          { icon: Sparkles, label: "Messages", value: messages },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-border bg-surface p-5">
            <s.icon className="size-4.5 text-muted-foreground" strokeWidth={1.7} />
            <p className="mt-3 text-2xl font-semibold tabular-nums">{s.value}</p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 divide-y divide-border rounded-2xl border border-border bg-surface">
        {[
          { icon: Sparkles, label: "Theme", value: theme === "system" ? "System" : theme === "light" ? "Light" : "Dark" },
          { icon: Globe, label: "Language", value: "English (US)" },
          { icon: Info, label: "About", value: "DocQuery AI v1.0.0" },
        ].map((row) => (
          <div key={row.label} className="flex items-center gap-3 px-5 py-4">
            <row.icon className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.7} />
            <span className="flex-1 text-sm">{row.label}</span>
            <span className="text-sm text-muted-foreground">{row.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
