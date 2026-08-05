import { createFileRoute, Link, useNavigate, Outlet, useRouterState } from "@tanstack/react-router";
import { motion } from "motion/react";
import {
  ArrowRight,
  Database,
  FileText,
  HardDrive,
  MessagesSquare,
  Sparkles,
  Upload,
  Loader2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/app/empty-state";
import { StatCard } from "@/components/app/stat-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UploadArea } from "@/components/app/upload-area";
import { useApp } from "@/context/app-context";
import { formatBytes, relativeTime } from "@/utils/format";
import { api } from "@/services/api";

export const Route = createFileRoute("/_workspace/workspace")({
  head: () => ({
    meta: [
      { title: "Dashboard — DocQuery AI" },
      {
        name: "description",
        content:
          "Your DocQuery AI workspace: recent conversations, knowledge base health, storage usage and document activity at a glance.",
      },
      { property: "og:title", content: "Dashboard — DocQuery AI" },
      {
        property: "og:description",
        content: "Recent conversations, knowledge base health and document activity.",
      },
    ],
  }),
  component: Dashboard,
});

const suggestedPrompts = [
  "Summarise the key risks across all documents",
  "What changed between Q1 and Q2?",
  "List every compliance obligation with page numbers",
  "Draft an executive brief in 5 bullet points",
];

function Dashboard() {
  const { user, documents, conversations, createConversation, refreshConversations, initialLoad } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

  const isExactWorkspace = useRouterState({
    select: (state) => state.location.pathname === "/workspace" || state.location.pathname === "/workspace/",
  });

  if (!isExactWorkspace) {
    return <Outlet />;
  }

  if (initialLoad) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-background">
        <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) return null;

  const totalMessages = conversations.reduce((sum, c) => sum + (c.messages?.length || 0), 0);
  const storage = documents.reduce((sum, d) => sum + d.sizeBytes, 0);
  const recent = [...conversations]
    .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))
    .slice(0, 5);

  const startNewChatWithPrompt = async (promptText: string) => {
    if (creating) return;
    setCreating(true);
    try {
      const conv = await createConversation("New Chat");
      navigate({
        to: "/workspace/chat/$conversationId",
        params: { conversationId: conv.id },
        search: { initQuery: promptText },
      });
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to start new chat");
    } finally {
      setCreating(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    startNewChatWithPrompt(query.trim());
  };

  const handleFilesUpload = async (files: File[]) => {
    if (creating) return;
    setCreating(true);
    const loadingToast = toast.loading("Creating conversation and uploading PDFs...");
    try {
      const conv = await createConversation("New Chat");
      await api.uploadDocuments(Number(conv.id), files);
      toast.dismiss(loadingToast);
      toast.success("Documents uploaded successfully!");
      await refreshConversations();
      navigate({
        to: "/workspace/chat/$conversationId",
        params: { conversationId: conv.id },
      });
    } catch (err: any) {
      console.error(err);
      toast.dismiss(loadingToast);
      toast.error("Failed to upload files and start conversation");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8 lg:py-14">
      <motion.header
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="text-sm text-muted-foreground">Welcome back, {user.name.split(" ")[0]}</p>
        <h1 className="mt-1.5 text-3xl font-semibold tracking-tight sm:text-4xl">
          Ask anything of your <span className="text-gradient">documents</span>
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
          {documents.length} document{documents.length === 1 ? "" : "s"} indexed and ready to
          answer questions with page-level citations.
        </p>
      </motion.header>

      {creating && (
        <div className="mt-6 flex items-center gap-2 text-sm text-primary animate-pulse">
          <Loader2 className="size-4 animate-spin" />
          <span>Setting up conversation...</span>
        </div>
      )}

      {/* Start Chat Area */}
      <div className="mt-8">
        <form onSubmit={handleSearchSubmit} className="relative max-w-2xl">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask a question to start a new chat..."
            className="h-12 pr-12 text-sm bg-surface/50 border-border focus:border-primary/60"
            disabled={creating}
          />
          <Button
            type="submit"
            size="icon"
            className="absolute right-1.5 top-1.5 size-9 rounded-lg"
            disabled={!query.trim() || creating}
          >
            <ArrowRight className="size-4" />
          </Button>
        </form>
      </div>

      {/* Suggested Prompts */}
      <div className="mt-4 grid max-w-2xl gap-2 sm:grid-cols-2">
        {suggestedPrompts.map((p) => (
          <button
            key={p}
            onClick={() => startNewChatWithPrompt(p)}
            disabled={creating}
            className="rounded-xl border border-border bg-surface px-4 py-3 text-left text-xs text-muted-foreground transition-all hover:-translate-y-0.5 hover:border-border-strong hover:text-foreground disabled:opacity-50"
          >
            {p}
          </button>
        ))}
      </div>

      <section className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={FileText} label="Documents" value={String(documents.length)} index={0} />
        <StatCard icon={MessagesSquare} label="Conversations" value={String(conversations.length)} index={1} />
        <StatCard icon={Sparkles} label="Messages" value={String(totalMessages)} index={2} />
        <StatCard icon={HardDrive} label="Storage used" value={formatBytes(storage)} delta="of 2 GB" index={3} />
      </section>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">Recent conversations</h2>
          </div>

          {recent.length === 0 ? (
            <EmptyState
              icon={MessagesSquare}
              title="No conversations yet"
              description="Start a conversation by typing a question above or uploading a PDF."
            />
          ) : (
            <div className="space-y-2.5">
              {recent.map((c, i) => (
                <motion.div
                  key={c.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Link
                    to="/workspace/chat/$conversationId"
                    params={{ conversationId: c.id }}
                    className="group flex items-center gap-4 rounded-2xl border border-border bg-surface px-4 py-3.5 transition-all hover:-translate-y-0.5 hover:border-border-strong"
                    style={{ boxShadow: "var(--shadow-soft)" }}
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                      <MessagesSquare className="size-4" strokeWidth={1.7} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{c.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {documents.filter((d) => d.conversationId === c.id).length} documents · {relativeTime(c.updatedAt)}
                      </span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </section>

        <aside>
          <h2 className="mb-4 text-lg font-semibold tracking-tight">Upload new documents</h2>
          <div className="rounded-2xl border border-border bg-surface p-2" style={{ boxShadow: "var(--shadow-soft)" }}>
            <UploadArea onFileSelect={handleFilesUpload} compact />
          </div>
        </aside>
      </div>
    </div>
  );
}
