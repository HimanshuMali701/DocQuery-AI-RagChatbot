import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { api } from "@/services/api";
import type { ChatMessage, Conversation, DocumentFile, UserProfile } from "@/types";

export type ThemeMode = "dark" | "light" | "system";

// Extended UserProfile with user_id
export interface AppUser extends UserProfile {
  user_id: number;
}

interface AppState {
  user: AppUser | null;
  documents: DocumentFile[];
  conversations: Conversation[];
  theme: ThemeMode;
  loading: boolean;
  initialLoad: boolean;
  setTheme: (t: ThemeMode) => void;
  loginUser: (userData: AppUser) => void;
  logoutUser: () => void;
  refreshConversations: () => Promise<void>;
  addDocuments: (files: DocumentFile[]) => void;
  removeDocument: (id: string) => Promise<void>;
  reindexDocument: (id: string) => Promise<void>;
  createConversation: (title: string) => Promise<Conversation>;
  deleteConversation: (id: string) => Promise<void>;
  togglePinned: (id: string) => void;
  appendMessage: (conversationId: string, message: ChatMessage) => void;
  updateMessage: (conversationId: string, messageId: string, patch: Partial<ChatMessage>) => void;
}

const AppContext = createContext<AppState | null>(null);

function applyTheme(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  const prefersLight =
    typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: light)").matches;
  const resolved = mode === "system" ? (prefersLight ? "light" : "dark") : mode;
  document.documentElement.classList.toggle("light", resolved === "light");
  document.documentElement.classList.toggle("dark", resolved === "dark");
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [documents, setDocuments] = useState<DocumentFile[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [theme, setThemeState] = useState<ThemeMode>("dark");
  const [loading, setLoading] = useState(true);
  const [initialLoad, setInitialLoad] = useState(true);

  // Load theme and user from localStorage on mount
  useEffect(() => {
    const storedTheme = window.localStorage.getItem("docquery-theme") as ThemeMode | null;
    if (storedTheme) setThemeState(storedTheme);
    applyTheme(storedTheme ?? "dark");

    const storedUser = window.localStorage.getItem("docquery-user");
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
      } catch (e) {
        console.error("Failed to parse stored user", e);
      }
    } else {
      setInitialLoad(false);
    }
    setLoading(false);
  }, []);

  const setTheme = (mode: ThemeMode) => {
    setThemeState(mode);
    window.localStorage.setItem("docquery-theme", mode);
    applyTheme(mode);
  };

  const loginUser = (userData: AppUser) => {
    setUser(userData);
    window.localStorage.setItem("docquery-user", JSON.stringify(userData));
  };

  const logoutUser = () => {
    setUser(null);
    setConversations([]);
    setDocuments([]);
    window.localStorage.removeItem("docquery-user");
  };

  // Fetch conversations and documents for logged-in user
  const refreshConversations = async () => {
    const storedUser = window.localStorage.getItem("docquery-user");
    if (!storedUser) {
      setInitialLoad(false);
      return;
    }
    
    let activeUser: AppUser;
    try {
      activeUser = JSON.parse(storedUser);
    } catch (e) {
      return;
    }

    try {
      const convs = await api.getConversations(activeUser.user_id);
      
      // Load local pinned status
      const pinnedIds = JSON.parse(window.localStorage.getItem(`pinned_convs_${activeUser.user_id}`) || "[]");
      
      // Load messages and pin status for each conversation
      const mappedConvs = await Promise.all(
        convs.map(async (c) => {
          try {
            const messages = await api.getHistory(Number(c.id));
            return {
              ...c,
              pinned: pinnedIds.includes(c.id),
              messages,
            };
          } catch (e) {
            console.error(`Failed to fetch history for conversation ${c.id}`, e);
            return {
              ...c,
              pinned: pinnedIds.includes(c.id),
              messages: [],
            };
          }
        })
      );

      setConversations(mappedConvs);

      // Fetch documents for all conversations in parallel to populate the dashboard statistics
      const docsPromises = convs.map(async (c) => {
        try {
          const docList = await api.listDocuments(Number(c.id));
          return docList.map((doc) => ({
            ...doc,
            conversationId: c.id,
          }));
        } catch (e) {
          console.error(`Failed to load documents for conversation ${c.id}`, e);
          return [];
        }
      });

      const allDocs = await Promise.all(docsPromises);
      setDocuments(allDocs.flat());
    } catch (e) {
      console.error("Failed to load conversations", e);
      toast.error("Failed to sync workspace conversations");
    } finally {
      setInitialLoad(false);
    }
  };


  // Trigger refresh when user state transitions to logged in
  useEffect(() => {
    if (user?.user_id) {
      refreshConversations();
    }
  }, [user?.user_id]);

  const togglePinned = (id: string) => {
    if (!user) return;
    setConversations((prev) => {
      const updated = prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c));
      const pinnedIds = updated.filter((c) => c.pinned).map((c) => c.id);
      window.localStorage.setItem(`pinned_convs_${user.user_id}`, JSON.stringify(pinnedIds));
      return updated;
    });
  };

  const createConversation = async (title: string): Promise<Conversation> => {
    if (!user || !user.user_id) {
      throw new Error("User not authenticated");
    }
    const conv = await api.createConversation(user.user_id, title);
    setConversations((prev) => [conv, ...prev]);
    return conv;
  };

  const deleteConversation = async (id: string) => {
    try {
      await api.deleteConversation(Number(id));
      setConversations((prev) => prev.filter((c) => c.id !== id));
      setDocuments((prev) => prev.filter((d) => d.conversationId !== id));
      toast.success("Conversation deleted successfully");
    } catch (e) {
      console.error("Failed to delete conversation", e);
      toast.error("Failed to delete conversation");
      throw e;
    }
  };

  const removeDocument = async (id: string) => {
    try {
      await api.deleteDocument(Number(id));
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      toast.success("Document deleted successfully");
    } catch (e) {
      console.error("Failed to delete document", e);
      toast.error("Failed to delete document");
      throw e;
    }
  };

  const reindexDocument = async (id: string) => {
    const doc = documents.find((d) => d.id === id);
    if (!doc || !doc.conversationId) return;
    
    try {
      // Set to loading status locally
      setDocuments((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status: "embedding", progress: 50 } : d))
      );
      await api.reindexDocuments(Number(doc.conversationId));
      
      // Update back to indexed
      setDocuments((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status: "indexed", progress: 100 } : d))
      );
      toast.success("Re-indexed successfully");
    } catch (e) {
      console.error("Failed to reindex document", e);
      setDocuments((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status: "failed", progress: 0 } : d))
      );
      toast.error("Failed to reindex document");
    }
  };

  const addDocuments = (files: DocumentFile[]) => {
    setDocuments((prev) => [...files, ...prev]);
  };

  const appendMessage = (conversationId: string, message: ChatMessage) => {
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? { ...c, messages: [...(c.messages || []), message], updatedAt: new Date().toISOString() }
          : c
      )
    );
  };

  const updateMessage = (conversationId: string, messageId: string, patch: Partial<ChatMessage>) => {
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              messages: (c.messages || []).map((m) => (m.id === messageId ? { ...m, ...patch } : m)),
            }
          : c
      )
    );
  };

  const value = useMemo<AppState>(
    () => ({
      user,
      documents,
      conversations,
      theme,
      loading,
      initialLoad,
      setTheme,
      loginUser,
      logoutUser,
      refreshConversations,
      addDocuments,
      removeDocument,
      reindexDocument,
      createConversation,
      deleteConversation,
      togglePinned,
      appendMessage,
      updateMessage,
    }),
    [user, documents, conversations, theme, loading, initialLoad]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
