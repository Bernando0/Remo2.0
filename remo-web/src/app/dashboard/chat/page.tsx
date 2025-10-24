// src/app/dashboard/chat/page.tsx
"use client";

import { useSearchParams } from "next/navigation";
import ConversationList from "@/components/chat/ConversationList";
import ChatWindow from "@/components/chat/ChatWindow";

export default function ChatPage() {
  const sp = useSearchParams();
  const conversationId = sp.get("c") ?? "";

  return (
    <div className="flex h-[calc(100vh-4rem)] gap-4">
      {/* Левая колонка - список диалогов */}
      <div className="w-80 flex-shrink-0 overflow-y-auto border-r bg-white">
        <div className="p-4 border-b">
          <h2 className="text-xl font-semibold">Чаты</h2>
        </div>
        <ConversationList />
      </div>

      {/* Правая колонка - окно чата */}
      <div className="flex-1 overflow-y-auto bg-white">
        {conversationId ? (
          <ChatWindow conversationId={conversationId} />
        ) : (
          <div className="flex h-full items-center justify-center text-neutral-500">
            Выберите диалог
          </div>
        )}
      </div>
    </div>
  );
}