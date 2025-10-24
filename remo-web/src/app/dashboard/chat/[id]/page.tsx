// src/app/dashboard/chat/page.tsx
"use client";

import { useSearchParams } from "next/navigation";
import ChatWindow from "@/components/chat/ChatWindow";

export default function DashboardChatPage() {
  const sp = useSearchParams();
  const conversationId = sp.get("c");

  return (
    <div className="grid grid-cols-[320px_1fr] h-[calc(100vh-80px)]">
      {/* Левая колонка (пока простая-заглушка без списка диалогов) */}
      <aside className="border-r p-4">
        <div className="font-semibold mb-2">Диалоги</div>
        {!conversationId && (
          <div className="text-sm text-neutral-500">
            Выберите проект и нажмите «Связаться», чтобы начать диалог.
          </div>
        )}
        {conversationId && (
          <div className="text-xs text-neutral-500">
            Открыт диалог: <span className="font-mono">{conversationId}</span>
          </div>
        )}
      </aside>

      {/* Правая колонка — окно переписки */}
      <main className="overflow-y-auto">
        {conversationId ? (
          <ChatWindow conversationId={conversationId} />
        ) : (
          <div className="h-full flex items-center justify-center text-neutral-500">
            Выберите беседу слева
          </div>
        )}
      </main>
    </div>
  );
}
