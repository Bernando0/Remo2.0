// src/components/chat/MessageBubble.tsx
"use client";

import { ChatMessage } from "@/lib/chat";

type Props = {
  message: ChatMessage;
  isOwn: boolean;
};

export default function MessageBubble({ message, isOwn }: Props) {
  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[70%] rounded-lg px-4 py-2 ${
          isOwn
            ? "bg-neutral-900 text-white"
            : "bg-neutral-100 text-neutral-900"
        }`}
      >
        {!isOwn && message.authorName && (
          <div className="text-xs font-medium mb-1 opacity-70">
            {message.authorName}
          </div>
        )}
        <div className="whitespace-pre-wrap break-words">{message.text}</div>
        <div
          className={`text-xs mt-1 ${
            isOwn ? "text-neutral-300" : "text-neutral-500"
          }`}
        >
          {new Date(message.createdAt).toLocaleTimeString("ru-RU", {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
      </div>
    </div>
  );
}