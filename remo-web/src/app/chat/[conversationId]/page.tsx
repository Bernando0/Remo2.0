// src/app/chat/[conversationId]/page.tsx
"use client";

import { useParams } from "next/navigation";
import ChatWindow from "@/components/chat/ChatWindow";

export default function ChatPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  if (!conversationId) return <div className="p-6">Открываем чат…</div>;
  return <ChatWindow conversationId={String(conversationId)} />;
}
