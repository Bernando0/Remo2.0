// src/components/chat/ChatWindow.tsx
"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchMessages, sendMessage, type ChatMessage } from "@/lib/chat";
import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/stores/auth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function ChatWindow({ conversationId }: { conversationId: string }) {
  const qc = useQueryClient();
  const { me } = useAuth();
  const [text, setText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: messages = [], isLoading, error } = useQuery<ChatMessage[]>({
    queryKey: ["chat", "messages", conversationId],
    queryFn: () => fetchMessages(conversationId),
    enabled: Boolean(conversationId),
    refetchInterval: 4000,
  });

  const sendMut = useMutation({
    mutationFn: () => {
      const msg = text.trim();
      if (!msg) throw new Error("Пустое сообщение");
      return sendMessage(conversationId, msg);
    },
    onSuccess: () => {
      setText("");
      qc.invalidateQueries({ queryKey: ["chat", "messages", conversationId] });
      qc.invalidateQueries({ queryKey: ["chat", "conversations"] });
    },
    onError: (err) => {
      console.error(err);
      toast.error("Не удалось отправить сообщение");
    },
  });

  // Автоскролл к последнему сообщению
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Отладка - выводим данные в консоль
  // Отладка - выводим данные в консоль
useEffect(() => {
  console.log("=== DEBUG ===");
  console.log("Current user ID:", me?.id);
  console.log("Current user type:", typeof me?.id);
  
  if (messages.length > 0) {
    console.log("First message:", messages[0]);
    console.log("First message authorId:", messages[0].authorId);
    console.log("First message authorId type:", typeof messages[0].authorId);
    console.log("Are they equal?", messages[0].authorId === me?.id);
    console.log("Strict comparison:", String(messages[0].authorId) === String(me?.id));
  }
}, [messages, me]);

  if (!conversationId) return null;
  
  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-neutral-500">Загрузка сообщений…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-red-600">Не удалось загрузить чат</div>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || sendMut.isPending) return;
    sendMut.mutate();
  };

  return (
    <div className="flex h-full flex-col">
      {/* Сообщения */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-neutral-500">
            Начните общение
          </div>
        ) : (
          messages.map((m: ChatMessage) => {
            const isMyMessage = m.authorId === me?.id;
            
            return (
              <div
                key={m.id ?? `${m.createdAt}-${m.text}`}
                className={`flex ${isMyMessage ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[70%] rounded-lg px-4 py-2 ${
                    isMyMessage
                      ? "bg-yellow-300 text-neutral-900"
                      : "bg-neutral-200 text-neutral-900"
                  }`}
                >
                  {/* Показываем authorId для отладки */}
                  <div className="text-[10px] opacity-50 mb-1">
                    ID: {m.authorId} {isMyMessage ? "(Вы)" : "(Собеседник)"}
                  </div>
                  
                  {!isMyMessage && m.authorName && (
                    <div className="text-xs font-medium mb-1 text-neutral-600">
                      {m.authorName}
                    </div>
                  )}
                  <div className="whitespace-pre-wrap break-words">{m.text}</div>
                  <div
                    className={`text-xs mt-1 ${
                      isMyMessage ? "text-blue-100" : "text-neutral-500"
                    }`}
                  >
                    {new Date(m.createdAt).toLocaleTimeString("ru-RU", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Форма отправки */}
      <div className="border-t bg-white p-4">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <textarea
            className="flex-1 resize-none rounded-md border border-neutral-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="Напишите сообщение… (Enter для отправки)"
            rows={3}
            disabled={sendMut.isPending}
          />
          <Button
            type="submit"
            disabled={!text.trim() || sendMut.isPending}
            className="self-end"
          >
            {sendMut.isPending ? "Отправка…" : "Отправить"}
          </Button>
        </form>
      </div>
    </div>
  );
}