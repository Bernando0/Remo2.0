"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueries } from "@tanstack/react-query";
import { fetchConversations, Conversation } from "@/lib/chat";
import { api } from "@/lib/api";
import { useAuth } from "@/stores/auth";
import { getContractorProfile } from "@/lib/contractor";
import {
  getProject,
  listProjectAttachments,
  type Project,
  type ProjectAttachment,
} from "@/lib/projects";

/* ───────────────── helpers ───────────────── */

const toPublicUrl = (u?: string | null) =>
  !u ? "" : /^https?:\/\//i.test(u) ? u : `${process.env.NEXT_PUBLIC_FILES_BASE_URL || ""}${u}`;

type Preview = { 
  title: string; 
  coverUrl: string | ""; 
  projectId: string;
  clientName?: string;
  contractorName?: string;
};

/** Получаем информацию о пользователе (клиент или подрядчик) */
async function fetchUserInfo(userId: string, role?: string) {
  try {
    // Если это подрядчик - используем getContractorProfile для получения названия компании
    if (role === "CONTRACTOR") {
      try {
        const profile = await getContractorProfile(userId);
        return profile.companyName || "Подрядчик";
      } catch (err) {
        console.error("Error fetching contractor profile:", err);
        return "Подрядчик";
      }
    }
    
    // Для клиента пока возвращаем заглушку
    // TODO: нужен эндпоинт для получения информации о клиенте
    return "Клиент";
  } catch (err) {
    console.error("Error fetching user info:", err);
    return role === "CONTRACTOR" ? "Подрядчик" : "Клиент";
  }
}

/** Получаем название, обложку и имена участников проекта */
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

  // Получаем имена клиента и подрядчика
  let clientName = "";
  let contractorName = "";
  
  // Пробуем получить из вложенных объектов проекта
  if ((p as any).client?.name) {
    clientName = (p as any).client.name;
  } else if (p.clientId) {
    clientName = await fetchUserInfo(String(p.clientId), "CLIENT");
  }
  
  // Для подрядчика обязательно получаем через getContractorProfile
  if ((p as any).contractor?.companyName) {
    contractorName = (p as any).contractor.companyName;
    console.log("✅ Got contractor name from project object:", contractorName);
  } else if (p.contractorId) {
    try {
      console.log("🔍 Fetching contractor profile for contractorId (userId):", p.contractorId);
      
      // contractorId в проекте = userId подрядчика
      // getContractorProfile принимает userId и запрашивает /api/v1/contractor-profile/profile/{userId}
      const contractorProfile = await getContractorProfile(String(p.contractorId));
      
      console.log("📦 Contractor profile received:", {
        id: contractorProfile.id,
        userId: contractorProfile.userId,
        companyName: contractorProfile.companyName,
      });
      
      contractorName = contractorProfile.companyName || "Подрядчик";
      console.log("✅ Final contractor name:", contractorName);
    } catch (err: any) {
      console.error("❌ Error loading contractor name:", {
        error: err.message,
        response: err.response?.data,
        status: err.response?.status,
      });
      contractorName = "Подрядчик";
    }
  } else {
    console.log("⚠️ No contractorId in project");
  }

  return {
    projectId,
    title: p.title || `Проект #${projectId}`,
    coverUrl: coverUrl || "",
    clientName,
    contractorName,
  };
}

/* ───────────────── UI ───────────────── */

export default function ConversationList() {
  const router = useRouter();
  const sp = useSearchParams();
  const activeId = sp.get("c") ?? "";
  const { me } = useAuth();
  const isContractor = me?.role === "CONTRACTOR";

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

        const projectTitle = pv?.title || (c.projectId ? `Проект #${c.projectId}` : null);
        
        // Если я подрядчик - показываю имя клиента, если клиент - название компании подрядчика
        // Сначала пробуем взять из conversation.peerName, потом из preview
        const displayName = c.peerName || (isContractor 
          ? (pv?.clientName || "Клиент")
          : (pv?.contractorName || "Подрядчик"));
        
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
              "w-full rounded-2xl px-3 py-3 text-left transition",
              isActive ? "bg-yellow-50" : "bg-white hover:bg-neutral-50",
              "flex items-center gap-3",
            ].join(" ")}
          >
            {/* превью проекта */}
            <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-neutral-200">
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
              {/* Имя собеседника и название проекта */}
              <div className="flex items-baseline gap-2 mb-0.5">
                <span className="font-semibold text-[15px] text-neutral-900">
                  {displayName.toUpperCase()}
                </span>
                {projectTitle && (
                  <span className="text-[13px] text-yellow-600 font-medium">
                    {projectTitle}
                  </span>
                )}
              </div>
              
              {/* Последнее сообщение */}
              {lastMessageText ? (
                <div className="text-[13px] text-neutral-600 line-clamp-1">
                  {lastMessageText}
                </div>
              ) : (
                <div className="text-[13px] text-neutral-400">Сообщений пока нет</div>
              )}
            </div>

            {/* правая часть: время и счётчик */}
            <div className="flex flex-col items-end gap-1.5 shrink-0 pl-2">
              {lastMessageTime && (
                <div className="text-[12px] text-neutral-400">
                  {new Date(lastMessageTime).toLocaleTimeString("ru-RU", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              )}
              {hasUnread && (
                <div className="flex h-5 min-w-[20px] px-1.5 items-center justify-center rounded-full bg-yellow-400 text-[11px] font-bold text-white">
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