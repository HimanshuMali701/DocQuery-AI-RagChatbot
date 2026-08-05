import axios from "axios";
import type { Conversation, ChatMessage, DocumentFile } from "@/types";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export const apiInstance = axios.create({
  baseURL: BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor to automatically add the X-User-Id header if user is authenticated
apiInstance.interceptors.request.use(
  (config) => {
    const storedUser = localStorage.getItem("docquery-user");
    if (storedUser) {
      try {
        const user = JSON.parse(storedUser);
        if (user && user.user_id) {
          config.headers["X-User-Id"] = String(user.user_id);
        }
      } catch (e) {
        console.error("Failed to parse stored user", e);
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export interface LoginResponse {
  user_id: number;
  name: string;
  email: string;
  success: boolean;
}

export interface SignupResponse {
  success: boolean;
  message: string;
}

export interface ConversationBackendResponse {
  conversation_id: number;
  title: string;
  created_at: string;
}

export interface MessageBackendResponse {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
}

export interface DocumentBackendResponse {
  id: number;
  filename: string;
  upload_time: string;
  size: number;
  status: string;
}

export interface KBStatusBackendResponse {
  knowledge_base_exists: boolean;
  document_count: number;
  vectorstore_exists: boolean;
  last_updated: string | null;
}

export interface ReindexBackendResponse {
  processing_time: number;
  chunk_count: number;
  embedding_model: string;
}

export interface ChatBackendResponse {
  answer: string;
  sources: { document: string; page: number }[];
  response_time: number;
  conversation_title: string;
}

export const api = {
  // Authentication
  login: async (email: string, password: string): Promise<LoginResponse> => {
    const res = await apiInstance.post<LoginResponse>("/api/auth/login", { email, password });
    return res.data;
  },

  signup: async (name: string, email: string, password: string): Promise<SignupResponse> => {
    const res = await apiInstance.post<SignupResponse>("/api/auth/signup", { name, email, password });
    return res.data;
  },

  // Conversations
  getConversations: async (userId: number): Promise<Conversation[]> => {
    const res = await apiInstance.get<ConversationBackendResponse[]>(`/api/conversations/${userId}`);
    return res.data.map((c) => ({
      id: String(c.conversation_id),
      title: c.title,
      updatedAt: c.created_at,
      pinned: false,
      documentIds: [],
      messages: [],
    }));
  },

  createConversation: async (userId: number, title: string): Promise<Conversation> => {
    const res = await apiInstance.post<ConversationBackendResponse>("/api/conversations", {
      user_id: userId,
      title: title || "New Chat",
    });
    return {
      id: String(res.data.conversation_id),
      title: res.data.title,
      updatedAt: res.data.created_at,
      pinned: false,
      documentIds: [],
      messages: [],
    };
  },

  renameConversation: async (conversationId: number, title: string): Promise<Conversation> => {
    const res = await apiInstance.put<ConversationBackendResponse>(`/api/conversations/${conversationId}`, {
      title,
    });
    return {
      id: String(res.data.conversation_id),
      title: res.data.title,
      updatedAt: res.data.created_at,
      pinned: false,
      documentIds: [],
      messages: [],
    };
  },

  deleteConversation: async (conversationId: number): Promise<void> => {
    await apiInstance.delete(`/api/conversations/${conversationId}`);
  },

  // Messages
  getHistory: async (conversationId: number): Promise<ChatMessage[]> => {
    const res = await apiInstance.get<MessageBackendResponse[]>(`/api/messages/${conversationId}`);
    return res.data.map((m, idx) => ({
      id: `msg_${idx}_${Date.now()}`,
      role: m.role,
      content: m.content,
      createdAt: m.timestamp || new Date().toISOString(),
      citations: [],
    }));
  },

  clearHistory: async (conversationId: number): Promise<void> => {
    await apiInstance.delete(`/api/messages/${conversationId}`);
  },

  // Chat
  queryChat: async (conversationId: number, question: string): Promise<ChatBackendResponse> => {
    const res = await apiInstance.post<ChatBackendResponse>("/api/chat", {
      conversation_id: conversationId,
      question,
    });
    return res.data;
  },

  // Documents
  listDocuments: async (conversationId: number): Promise<DocumentFile[]> => {
    const res = await apiInstance.get<DocumentBackendResponse[]>(`/api/documents/${conversationId}`);
    return res.data.map((d) => ({
      id: String(d.id),
      name: d.filename,
      sizeBytes: d.size,
      pages: 0,
      uploadedAt: d.upload_time,
      status: (d.status.toLowerCase() === "ready" ? "indexed" : d.status.toLowerCase()) as any,
      progress: 100,
      vectors: 0,
    }));
  },

  deleteDocument: async (documentId: number): Promise<void> => {
    await apiInstance.delete(`/api/documents/${documentId}`);
  },

  reindexDocuments: async (conversationId: number): Promise<ReindexBackendResponse> => {
    const res = await apiInstance.post<ReindexBackendResponse>(`/api/documents/reindex/${conversationId}`);
    return res.data;
  },

  getKBStatus: async (conversationId: number): Promise<KBStatusBackendResponse> => {
    const res = await apiInstance.get<KBStatusBackendResponse>(`/api/documents/status/${conversationId}`);
    return res.data;
  },

  uploadDocuments: async (
    conversationId: number,
    files: File[],
    onProgress?: (progressEvent: any) => void
  ): Promise<any> => {
    const formData = new FormData();
    formData.append("conversation_id", String(conversationId));
    files.forEach((file) => {
      formData.append("files", file);
    });

    const res = await apiInstance.post("/api/documents/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      onUploadProgress: onProgress,
    });
    return res.data;
  },
};
