// src/components/chat/ChatWindow.tsx
"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchMessages, sendMessage, type ChatMessage } from "@/lib/chat";
import { getProject, listProjectAttachments, type Project, type ProjectAttachment } from "@/lib/projects";
import { getContractorProfile, makePublicUrl } from "@/lib/contractor";
import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/stores/auth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import Image from "next/image";
import { Pin, FileText } from "lucide-react";
import { api } from "@/lib/api";

/** Получаем информацию о собеседнике */
async function fetchPeerInfo(userId: string, role?: string) {
  try {
    // Если это подрядчик - используем getContractorProfile для получения названия компании и аватара
    if (role === "CONTRACTOR") {
      try {
        const profile = await getContractorProfile(userId);
        return {
          name: profile.companyName || "Подрядчик",
          avatar: profile.avatarUrl || null,
        };
      } catch (err) {
        console.error("Error fetching contractor profile:", err);
        return {
          name: "Подрядчик",
          avatar: null,
        };
      }
    }
    
    // Для клиента пока возвращаем заглушку
    // TODO: нужен эндпоинт для получения информации о клиенте
    return {
      name: "Клиент",
      avatar: null,
    };
  } catch (err) {
    console.error("Error fetching peer info:", err);
    return {
      name: role === "CONTRACTOR" ? "Подрядчик" : "Клиент",
      avatar: null,
    };
  }
}

export default function ChatWindow({ conversationId }: { conversationId: string }) {
  const qc = useQueryClient();
  const { me } = useAuth();
  const [text, setText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isContractor = me?.role === "CONTRACTOR";

  const { data: messages = [], isLoading, error } = useQuery<ChatMessage[]>({
    queryKey: ["chat", "messages", conversationId],
    queryFn: () => fetchMessages(conversationId),
    enabled: Boolean(conversationId),
    refetchInterval: 4000,
  });

  // Получаем информацию о проекте
  const projectId = messages[0]?.projectId;
  
  const { data: projectData } = useQuery({
    queryKey: ["chat", "project-info", projectId],
    queryFn: async () => {
      if (!projectId) return null;
      const project: Project = await getProject(String(projectId));
      const attachments = await listProjectAttachments(String(projectId));
      
      // Получаем информацию о собеседнике
      let peerInfo = { name: "", avatar: null };
      if (isContractor && project.clientId) {
        peerInfo = await fetchPeerInfo(String(project.clientId), "CLIENT");
      } else if (!isContractor && project.contractorId) {
        peerInfo = await fetchPeerInfo(String(project.contractorId), "CONTRACTOR");
      }
      
      return {
        project,
        attachments: attachments as ProjectAttachment[],
        peerName: peerInfo.name,
        peerAvatar: peerInfo.avatar,
      };
    },
    enabled: Boolean(projectId),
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

  const project = projectData?.project;
  const attachments = projectData?.attachments || [];
  const peerName = projectData?.peerName || "Собеседник";
  const peerAvatar = projectData?.peerAvatar;
  const projectTitle = project?.title || (projectId ? `Проект #${projectId}` : "");

  // Используем makePublicUrl для корректных путей к изображениям
  const avatarSrc = peerAvatar ? makePublicUrl(peerAvatar) : null;

  return (
    <div className="flex h-full flex-col">
      {/* Шапка с информацией о проекте и собеседнике */}
      {project && (
        <div className="border-b bg-white p-4">
          <div className="flex items-center gap-3">
            {/* Аватар собеседника */}
            <div className="h-12 w-12 rounded-full bg-neutral-200 flex items-center justify-center overflow-hidden shrink-0">
              {avatarSrc ? (
                <Image 
                  src={avatarSrc} 
                  alt="" 
                  width={48} 
                  height={48} 
                  className="object-cover w-full h-full" 
                />
              ) : (
                <span className="text-lg font-medium text-neutral-600">
                  {peerName.charAt(0).toUpperCase()}
                </span>
              )}
            </div>

            {/* Информация о собеседнике */}
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-[15px] text-neutral-900">
                {peerName.toUpperCase()}
              </div>
              <div className="text-[12px] text-neutral-500">
                {projectTitle}
              </div>
            </div>

            {/* Превью вложений проекта */}
            {attachments.length > 0 && (
              <div className="flex items-center gap-2">
                {attachments.slice(0, 2).map((att) => {
                  const attUrl = makePublicUrl(att.url);
                  return (
                    <div key={att.id} className="h-12 w-12 rounded-lg overflow-hidden bg-neutral-100 relative">
                      {attUrl && (
                        <Image 
                          src={attUrl} 
                          alt="" 
                          fill 
                          className="object-cover"
                          sizes="48px"
                        />
                      )}
                    </div>
                  );
                })}
                {attachments.length > 2 && (
                  <div className="h-12 w-12 rounded-lg bg-neutral-200 flex items-center justify-center text-neutral-600 text-sm font-medium">
                    +{attachments.length - 2}
                  </div>
                )}
              </div>
            )}

            {/* Иконки действий */}
            <div className="flex items-center gap-2">
              <button className="h-10 w-10 rounded-lg bg-black flex items-center justify-center hover:bg-neutral-800 transition">
                <FileText className="h-5 w-5 text-white" />
              </button>
              <button className="h-10 w-10 rounded-lg border border-neutral-300 flex items-center justify-center hover:bg-neutral-50 transition">
                <Pin className="h-5 w-5 text-neutral-600" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Сообщения */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-neutral-50">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-neutral-500">
            Начните общение
          </div>
        ) : (
          messages.map((m: ChatMessage) => {
            const isMyMessage = String(m.authorId) === String(me?.id);
            
            return (
              <div
                key={m.id ?? `${m.createdAt}-${m.text}`}
                className={`flex ${isMyMessage ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[70%] rounded-2xl px-4 py-2.5 shadow-sm ${
                    isMyMessage
                      ? "bg-yellow-100 text-neutral-900"
                      : "bg-white text-neutral-900"
                  }`}
                >
                  <div className="whitespace-pre-wrap break-words text-[14px] leading-relaxed">
                    {m.text}
                  </div>
                  <div className="flex items-center justify-end gap-1 mt-1">
                    <div className="text-[11px] text-neutral-400">
                      {new Date(m.createdAt).toLocaleTimeString("ru-RU", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                    {isMyMessage && (
                      <div className="text-[11px] text-neutral-400">✓</div>
                    )}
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
        <div className="flex gap-3 items-end">
          <textarea
            className="flex-1 resize-none rounded-2xl border border-neutral-200 px-4 py-3 text-[14px] outline-none focus:border-neutral-300 focus:ring-0 bg-neutral-50"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="Напишите сообщение…"
            rows={1}
            disabled={sendMut.isPending}
          />
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={!text.trim() || sendMut.isPending}
            className="rounded-xl bg-neutral-900 hover:bg-neutral-800 px-6 h-11"
          >
            {sendMut.isPending ? "..." : "Отправить"}
          </Button>
        </div>
      </div>
    </div>
  );
}