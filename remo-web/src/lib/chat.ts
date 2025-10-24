// src/lib/chat.ts
import { api } from "@/lib/api";

/** ===== Types ===== */
export type LastMessage = {
  id: string;
  createdAt: string;
  senderId: string;
  text: string;
  attachmentUrl?: string | null;
  readAt?: string | null;
};

export type Conversation = {
  id: string;
  title?: string;
  projectId?: string;
  peerName?: string;
  unreadCount?: number;
  lastMessageText?: string;
  lastMessageAt?: string;
  lastMessage?: LastMessage;
};

export type ChatMessage = {
  id: string;
  text: string;
  authorId: string;
  authorName?: string;
  createdAt: string;
  conversationId?: string;
};

export type ContactResp =
  | { conversationId?: string; id?: string; conversation?: { id?: string } }
  | any;

/** Вытаскиваем conversationId из самых разных ответов */
function extractConversationId(data: any, headers?: any): string | null {
  const id =
    data?.conversationId ??
    data?.id ??
    data?.conversation?.id ??
    null;

  if (id) return String(id);

  const loc: string | undefined =
    headers?.location || headers?.Location || data?.location;

  if (loc) {
    const last = String(loc).split("/").filter(Boolean).pop();
    if (last) return last;
  }
  return null;
}

/** ====== LIST (для левой колонки) ====== */
export async function fetchConversations(): Promise<Conversation[]> {
  try {
    const { data } = await api.get("/api/v1/conversations/mine");
    if (Array.isArray(data)) return data as Conversation[];
    return (data?.items ?? data?.data ?? []) as Conversation[];
  } catch (e: any) {
    if (e?.response?.status === 404) return [];
    throw e;
  }
}

/** ====== CLIENT SIDE: старт общения с рекомендованным исполнителем ====== */
export async function startConversation(payload: {
  projectId: string;
  contractorId: string;
  text?: string;
}): Promise<{ conversationId: string }> {
  const { data, headers } = await api.post("/api/v1/conversations/start", payload);
  const id = extractConversationId(data, headers);
  if (!id) throw new Error("startConversation: cannot extract conversationId");
  return { conversationId: id };
}

/** ====== CONTRACTOR SIDE: контакт по проекту ====== */
export async function contactByProject(projectId: string): Promise<{ conversationId: string }> {
  const resp = await api.post<ContactResp>(`/api/v1/conversations/${projectId}/contact`);
  const convId = extractConversationId(resp.data, resp.headers);
  if (!convId) throw new Error("contact: cannot extract conversationId from response");
  return { conversationId: convId };
}

/** ====== Messages ====== */
export async function fetchMessages(conversationId: string): Promise<ChatMessage[]> {
  const { data } = await api.get(`/api/v1/conversations/messages/${conversationId}`);
  const rawMessages = Array.isArray(data) ? data : (data?.items ?? data?.data ?? []);
  
  // Маппим senderId -> authorId, если authorId отсутствует
  return rawMessages.map((msg: any) => ({
    ...msg,
    authorId: msg.authorId ?? msg.senderId,
    authorName: msg.authorName ?? msg.senderName ?? msg.sender?.name,
  }));
}

export async function sendMessage(conversationId: string, text: string): Promise<ChatMessage> {
  const { data } = await api.post(
    `/api/v1/conversations/messages/${conversationId}`,
    { text }
  );
  return data;
}