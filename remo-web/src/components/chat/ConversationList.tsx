"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueries } from "@tanstack/react-query";
import { fetchConversations, Conversation } from "@/lib/chat";
import {
  getProject,
  listProjectAttachments,
  type Project,
  type ProjectAttachment,
} from "@/lib/projects";

/* ───────────────── helpers ───────────────── */

const toPublicUrl = (u?: string | null) =>
  !u ? "" : /^https?:\/\//i.test(u) ? u : `${process.env.NEXT_PUBLIC_FILES_BASE_URL || ""}${u}`;

type Preview = { title: string; coverUrl: string | ""; projectId: string };

/** Получаем название и обложку проекта */
async function fetchProjectPreview(projectId: string): Promise<Preview> {
  const p: Project = await getProject(projectId);
  let coverUrl = "";

  // если у проекта задана обложка — берём её
  if (p.coverAttachmentId) {
    const all = await listProjectAttachments(projectId);
    const found = (all as ProjectAttachment[]).find((a) => a.id === p.coverAttachmentId);
    coverUrl = toPublicUrl(found?.url);
  }

  // если обложки нет — берём первое вложение
  if (!coverUrl) {
    const all = await listProjectAttachments(projectId);
    const first = (all as ProjectAttachment[])[0];
    coverUrl = toPublicUrl(first?.url);
  }

  return {
    projectId,
    title: p.title || `Проект #${projectId}`,
    coverUrl: coverUrl || "",
  };
}

/* ───────────────── UI ───────────────── */

export default function ConversationList() {
  const router = useRouter();
  const sp = useSearchParams();
  const activeId = sp.get("c") ?? "";

  // 1) список диалогов
  const { data: conversations = [], isLoading, error } = useQuery({
    queryKey: ["chat", "conversations"],
    queryFn: fetchConversations,
    refetchInterval: 5000,
  });

  // 2) прелоады превью для всех, где есть projectId
  const previewsQueries = useQueries({
    queries: conversations.map((c) => ({
      queryKey: ["chat", "conv-preview", c.projectId],
      queryFn: () => fetchProjectPreview(String(c.projectId)),
      enabled: !!c.projectId,
      staleTime: 60_000,
    })),
  });

  // Соберём словарь projectId -> Preview
  const previewMap = new Map<string, Preview>();
  previewsQueries.forEach((q) => {
    const data = q.data as Preview | undefined;
    if (data?.projectId) previewMap.set(data.projectId, data);
  });

  if (isLoading) {
    return <div className="p-4 text-sm text-neutral-500">Загрузка…</div>;
  }
  if (error) {
    return <div className="p-4 text-sm text-red-600">Не удалось загрузить диалоги</div>;
  }
  if (!conversations.length) {
    return <div className="p-4 text-sm text-neutral-500">Пока нет диалогов</div>;
  }

  return (
    <div className="space-y-2">
      {conversations.map((c: Conversation) => {
        const isActive = c.id === activeId;
        const pv = c.projectId ? previewMap.get(String(c.projectId)) : undefined;

        const title =
          pv?.title ||
          c.title ||
          c.peerName ||
          (c.projectId ? `Проект #${c.projectId}` : "Диалог");

        const cover = pv?.coverUrl || "";

        // Извлекаем данные из lastMessage
        const lastMessageText = c.lastMessage?.text || c.lastMessageText || "";
        const lastMessageTime = c.lastMessage?.createdAt || c.lastMessageAt;
        const hasUnread = c.unreadCount && c.unreadCount > 0;

        return (
          <button
            key={c.id}
            onClick={() => router.push(`/dashboard/chat?c=${encodeURIComponent(c.id)}`)}
            className={[
              "w-full rounded-2xl border px-3 py-2 text-left transition",
              isActive ? "bg-yellow-50 border-yellow-200" : "hover:bg-neutral-50",
              "flex items-center gap-3",
            ].join(" ")}
          >
            {/* превью проекта */}
            <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-neutral-200">
              {cover ? (
                <Image
                  src={cover}
                  alt=""
                  fill
                  className="object-cover"
                  sizes="80px"
                />
              ) : null}
            </div>

            {/* текстовая часть */}
            <div className="flex-1 min-w-0">
              <div className="font-semibold leading-tight line-clamp-1">{title}</div>
              {lastMessageText ? (
                <div className="mt-1 text-[13px] text-neutral-600 line-clamp-1">
                  {lastMessageText}
                </div>
              ) : (
                <div className="mt-1 text-[13px] text-neutral-400">Сообщений пока нет</div>
              )}
            </div>

            {/* правая часть: время и счётчик */}
            <div className="flex flex-col items-end gap-1 shrink-0 pl-2">
              {lastMessageTime && (
                <div className="text-[12px] text-neutral-500">
                  {new Date(lastMessageTime).toLocaleTimeString("ru-RU", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              )}
              {hasUnread && (
                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-yellow-400 text-[11px] font-semibold text-white">
                  {c.unreadCount}
                </div>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}