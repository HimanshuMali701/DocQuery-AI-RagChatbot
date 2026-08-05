export type DocumentStatus = "processing" | "embedding" | "indexed" | "failed";

export interface DocumentFile {
  id: string;
  name: string;
  sizeBytes: number;
  pages: number;
  uploadedAt: string;
  status: DocumentStatus;
  progress: number;
  vectors: number;
  conversationId?: string;
}

export interface Citation {
  id: string;
  documentName: string;
  page: number;
  snippet: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  citations?: Citation[];
  elapsedMs?: number;
  feedback?: "up" | "down" | null;
}

export interface Conversation {
  id: string;
  title: string;
  updatedAt: string;
  pinned: boolean;
  documentIds: string[];
  messages: ChatMessage[];
}

export interface ActivityItem {
  id: string;
  kind: "upload" | "chat" | "index" | "delete";
  label: string;
  meta: string;
  at: string;
}

export interface UserProfile {
  name: string;
  email: string;
  initials: string;
  plan: string;
  joinedAt: string;
}
