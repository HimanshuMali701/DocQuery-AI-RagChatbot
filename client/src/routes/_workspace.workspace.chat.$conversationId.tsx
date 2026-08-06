import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  Database,
  FileText,
  Sparkles,
  Trash2,
  Upload,
  Zap,
  BookOpen,
  Info,
  ChevronRight,
  PanelRightClose,
  PanelRightOpen,
  HelpCircle,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { ChatBubble, MessageSkeleton, ThinkingIndicator } from "@/components/app/chat-bubble";
import { UploadArea } from "@/components/app/upload-area";
import { DocumentCard } from "@/components/app/document-card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useApp } from "@/context/app-context";
import { api } from "@/services/api";
import type { ChatMessage, Citation, DocumentFile } from "@/types";

const chatSearchSchema = z.object({
  initQuery: z.string().optional(),
});

export const Route = createFileRoute(
  "/_workspace/workspace/chat/$conversationId",
)({
  validateSearch: chatSearchSchema,
  head: () => ({
    meta: [
      { title: "Chat — DocQuery AI" },
      {
        name: "description",
        content:
          "Chat with your indexed PDFs. Streamed answers with markdown, tables, code blocks and page-level source citations.",
      },
      { property: "og:title", content: "Chat — DocQuery AI" },
      {
        property: "og:description",
        content: "Streamed answers grounded in your documents, with page-level citations.",
      },
    ],
  }),
  component: ChatPage,
});

function ChatPage() {
  const { conversationId } = Route.useParams();
  const { initQuery } = Route.useSearch();
  const navigate = useNavigate();
  const {
    conversations,
    documents,
    initialLoad,
    appendMessage,
    updateMessage,
    deleteConversation,
    addDocuments,
    removeDocument,
    reindexDocument,
    refreshConversations,
  } = useApp();

  const conversation = conversations.find((c) => c.id === conversationId);
  const [input, setInput] = useState("");
  const [phase, setPhase] = useState<"idle" | "thinking" | "streaming">("idle");
  const [streamText, setStreamText] = useState("");
  const [showScroll, setShowScroll] = useState(false);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [useStreaming, setUseStreaming] = useState(true);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () =>
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });

  // Handle scrolling when messages/stream change
  useEffect(() => {
    scrollToBottom();
  }, [conversation?.messages?.length, streamText]);

  // Dynamic textarea sizing
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  // Handle initial query from Welcome screen redirect
  useEffect(() => {
    if (initQuery && conversation && phase === "idle") {
      // Clear URL parameter so refreshing does not trigger it again
      navigate({
        search: { initQuery: undefined },
        replace: true,
      } as any);
      // Delay slightly to ensure component has fully mounted
      setTimeout(() => {
        send(initQuery);
      }, 300);
    }
  }, [initQuery, conversation]);

  if (initialLoad) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-background">
        <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
        <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
          <Trash2 className="size-5" />
        </div>
        <h1 className="text-lg font-semibold tracking-tight">This conversation was deleted</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          It is no longer available. Start a new one to keep going.
        </p>
        <Button asChild className="mt-6">
          <Link to="/workspace">Go to Workspace</Link>
        </Button>
      </div>
    );
  }

  const chatDocs = documents.filter((d) => d.conversationId === conversationId);
  const ready = chatDocs.length > 0 && chatDocs.every((d) => d.status === "indexed");

  const send = async (text: string) => {
    if (!text.trim() || phase !== "idle") return;

    // Check if documents are ready in the knowledge base
    if (chatDocs.length === 0) {
      toast.warning("Please upload at least one PDF to the knowledge base first.");
      setShowRightPanel(true);
      return;
    }

    const userMessageId = `msg_user_${Date.now()}`;
    const questionText = text.trim();

    appendMessage(conversation.id, {
      id: userMessageId,
      role: "user",
      content: questionText,
      createdAt: new Date().toISOString(),
    });
    setInput("");
    setPhase("thinking");

    if (useStreaming) {
      // Real-time SSE Streaming
      try {
        const baseUrl = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/+$/, "");
        const response = await fetch(
          `${baseUrl}/api/chat/stream`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-User-Id": String(localStorage.getItem("docquery-user") ? JSON.parse(localStorage.getItem("docquery-user")!).user_id : "1"),
            },
            body: JSON.stringify({
              conversation_id: Number(conversationId),
              question: questionText,
            }),
          }
        );

        if (!response.ok) {
          throw new Error(await response.text());
        }

        setPhase("streaming");
        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        let currentResponseText = "";

        if (reader) {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            currentResponseText += chunk;
            setStreamText(currentResponseText);
          }
        }

        // Complete assistant message saving to state
        appendMessage(conversation.id, {
          id: `msg_assistant_${Date.now()}`,
          role: "assistant",
          content: currentResponseText,
          createdAt: new Date().toISOString(),
        });
        setStreamText("");
        setPhase("idle");
        
        // Refresh conversations to get updated title or history if changed
        await refreshConversations();
      } catch (err: any) {
        console.error(err);
        toast.error("Streaming error: " + err.message);
        setPhase("idle");
        setStreamText("");
      }
    } else {
      // High Precision Normal Mode (with citations and response time)
      const startTime = Date.now();
      try {
        const data = await api.queryChat(Number(conversationId), questionText);
        
        // Map backend sources to frontend citations
        const citationsList: Citation[] = data.sources.map((s, index) => ({
          id: `cit_${Date.now()}_${index}`,
          documentName: s.document,
          page: s.page,
          snippet: "",
        }));

        appendMessage(conversation.id, {
          id: `msg_assistant_${Date.now()}`,
          role: "assistant",
          content: data.answer,
          createdAt: new Date().toISOString(),
          citations: citationsList,
          elapsedMs: Date.now() - startTime,
        });

        setPhase("idle");
        
        // Refresh conversations to sync
        await refreshConversations();
      } catch (err: any) {
        console.error(err);
        toast.error("Query error", {
          description: err.response?.data?.detail || err.message,
        });
        setPhase("idle");
      }
    }
  };

  const handleDocumentUploaded = (newDocs: DocumentFile[]) => {
    // Replace current docs with latest listed documents
    refreshConversations();
  };

  const suggestedPrompts = [
    "Summarise the key risks across all documents",
    "What changed between Q1 and Q2?",
    "List every compliance obligation with page numbers",
    "Draft an executive brief in 5 bullet points",
  ];

  return (
    <div className="flex h-full min-w-0 flex-1 overflow-hidden bg-background">
      {/* Central Chat Panel */}
      <div className="flex min-w-0 flex-1 flex-col border-r border-border">
        <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-5 py-3.5 sm:px-8">
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-medium tracking-tight">
                {conversation.title}
              </h1>
              <div className="mt-1 flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                <Badge
                  variant="outline"
                  className={
                    chatDocs.length > 0 && ready
                      ? "border-success/25 bg-success/12 text-success"
                      : "border-warning/25 bg-warning/12 text-warning"
                  }
                >
                  <Database className="size-3" />
                  {chatDocs.length === 0
                    ? "Upload PDFs"
                    : ready
                    ? "Knowledge base ready"
                    : "Indexing..."}
                </Badge>
                <span className="truncate">
                  {chatDocs.length} document{chatDocs.length === 1 ? "" : "s"}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {/* Streaming Mode Toggle */}
              {/* <Button
                variant="ghost"
                size="sm"
                onClick={() => setUseStreaming((prev) => !prev)}
                title={useStreaming ? "Switch to High Precision Mode" : "Switch to Streaming Mode"}
                className={cn(
                  "h-8 px-2 text-xs border border-transparent",
                  useStreaming
                    ? "text-violet hover:text-violet bg-violet/8 border-violet/15"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {useStreaming ? <Zap className="size-3.5 mr-1" /> : <BookOpen className="size-3.5 mr-1" />}
                {useStreaming ? "Streaming" : "Precision (Citations)"}
              </Button> */}

              {/* Right Panel Toggle */}
              <Button
                variant="outline"
                size="sm"
                className="h-8"
                onClick={() => setShowRightPanel((prev) => !prev)}
                aria-label="Toggle documents sidebar"
              >
                {showRightPanel ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
                <span className="hidden sm:inline ml-1.5">Documents</span>
              </Button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="icon" className="size-8" aria-label="Delete conversation">
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this conversation?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will permanently remove the chat history and all associated database records.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={async () => {
                        await deleteConversation(conversation.id);
                        navigate({ to: "/workspace" });
                      }}
                    >
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </header>

        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            setShowScroll(el.scrollHeight - el.scrollTop - el.clientHeight > 240);
          }}
          className="relative min-h-0 flex-1 overflow-y-auto"
        >
          <div className="mx-auto max-w-4xl space-y-8 px-5 py-8 sm:px-8">
            {conversation.messages.length === 0 && phase === "idle" && (
              <div className="py-10 text-center">
                <div
                  className="mx-auto mb-5 grid size-12 place-items-center rounded-2xl"
                  style={{ background: "var(--gradient-brand)" }}
                >
                  <Sparkles className="size-5 text-primary-foreground" />
                </div>
                <h2 className="text-xl font-semibold tracking-tight font-sans">
                  Ask anything about these documents
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Every answer is grounded in your uploaded PDFs. In Precision mode, click citation badges to read context.
                </p>
                <div className="mx-auto mt-7 grid max-w-2xl gap-2.5 sm:grid-cols-2">
                  {suggestedPrompts.map((p) => (
                    <button
                      key={p}
                      onClick={() => send(p)}
                      className="rounded-xl border border-border bg-surface px-4 py-3 text-left text-xs text-muted-foreground transition-all hover:-translate-y-0.5 hover:border-border-strong hover:text-foreground"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {conversation.messages.map((m: ChatMessage) => (
              <ChatBubble
                key={m.id}
                message={m}
                onRegenerate={() => send(m.content)}
                onFeedback={(value) =>
                  updateMessage(conversation.id, m.id, {
                    feedback: m.feedback === value ? null : value,
                  })
                }
              />
            ))}

            <AnimatePresence>
              {phase === "thinking" && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                  <ThinkingIndicator />
                  <MessageSkeleton />
                </motion.div>
              )}
            </AnimatePresence>

            {phase === "streaming" && (
              <ChatBubble
                streaming
                message={{
                  id: "streaming",
                  role: "assistant",
                  content: streamText,
                  createdAt: new Date().toISOString(),
                }}
              />
            )}
          </div>
        </div>

        <div className="relative border-t border-border bg-background/80 backdrop-blur-xl">
          <AnimatePresence>
            {showScroll && (
              <motion.button
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                onClick={scrollToBottom}
                aria-label="Scroll to bottom"
                className="absolute -top-14 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-border bg-surface text-muted-foreground shadow-lg transition-colors hover:text-foreground"
              >
                <ArrowDown className="size-4" />
              </motion.button>
            )}
          </AnimatePresence>

          <div className="mx-auto max-w-4xl px-5 py-4 sm:px-8">
            <div className="relative rounded-2xl border border-border bg-surface transition-colors focus-within:border-primary/60">
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                rows={1}
                placeholder="Ask a question about your documents…"
                className="max-h-[200px] min-h-[56px] resize-none border-0 bg-transparent py-4 pr-14 pl-4 text-[15px] shadow-none focus-visible:ring-0"
              />
              <Button
                size="icon"
                onClick={() => send(input)}
                disabled={!input.trim() || phase !== "idle"}
                aria-label="Send message"
                className="absolute right-2.5 bottom-2.5 size-9 rounded-xl"
              >
                <ArrowUp className="size-4" />
              </Button>
            </div>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
              <FileText className="size-3" />
              Answers are generated from {chatDocs.length} document{chatDocs.length === 1 ? "" : "s"} in this knowledge base.
            </p>
          </div>
        </div>
      </div>

      {/* Right Knowledge Base Panel */}
      <AnimatePresence>
        {showRightPanel && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 340, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="flex flex-col h-full bg-surface shrink-0 border-l border-border"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="text-sm font-semibold tracking-tight flex items-center gap-2">
                <Database className="size-4 text-primary" />
                Knowledge Base
              </h2>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 text-muted-foreground hover:text-foreground"
                onClick={() => setShowRightPanel(false)}
                aria-label="Close panel"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Ingest Documents
                </h3>
                <UploadArea
                  conversationId={Number(conversationId)}
                  onUploaded={handleDocumentUploaded}
                  compact
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Indexed PDFs ({chatDocs.length})
                  </h3>
                </div>

                {chatDocs.length === 0 ? (
                  <div className="rounded-xl border border-border border-dashed p-6 text-center">
                    <p className="text-xs text-muted-foreground">
                      No PDFs uploaded to this chat. Ingest documents to get grounded answers.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {chatDocs.map((doc, idx) => (
                      <DocumentCard
                        key={doc.id}
                        doc={doc}
                        index={idx}
                        onDelete={removeDocument}
                        onReindex={reindexDocument}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function cn(...classes: any[]) {
  return classes.filter(Boolean).join(" ");
}
