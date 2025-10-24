// src/lib/contractor.ts
"use client";
import { api } from "@/lib/api";

/* ───────────────── Base URLs & URL helpers ───────────────── */

const API_BASE =
  (api?.defaults?.baseURL as string | undefined) ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE ||
  "";

const UPLOADS_BASE =
  process.env.NEXT_PUBLIC_UPLOADS_BASE_URL ||
  API_BASE; // если отдельной переменной нет — используем API_BASE

/** Делает URL публичным:
 *  - относительные пути → приклеиваем к UPLOADS_BASE
 *  - абсолютные http(s), но с localhost/127.0.0.1 → переписываем origin на UPLOADS_BASE
 */
export function makePublicUrl(raw?: string | null): string | undefined {
  if (!raw) return undefined;

  try {
    if (/^https?:\/\//i.test(raw)) {
      if (!UPLOADS_BASE) return raw;
      const u = new URL(raw);
      const base = new URL(UPLOADS_BASE);

      // переписываем только локальные адреса
      if (["localhost", "127.0.0.1", "::1"].includes(u.hostname)) {
        u.protocol = base.protocol;
        u.host = base.host; // вместе с портом
        return u.toString();
      }
      return raw;
    }

    // относительный путь
    const base = (UPLOADS_BASE || "").replace(/\/+$/, "");
    const path = raw.replace(/^\/+/, "");
    return `${base}/${path}`;
  } catch {
    return raw || undefined;
  }
}

/** Вернуть копию объекта вложения с publicUrl */
export function withPublicUrl<T extends { url?: string | null }>(
  obj: T
): T & { publicUrl?: string } {
  const publicUrl = makePublicUrl(obj.url || undefined);
  return { ...obj, publicUrl };
}

/* ───────────────── Types ───────────────── */

export type ContractorProfile = {
  id: string;
  userId: string;
  companyName?: string;
  about?: string;
  // вариант 1: бэк отдаёт имена категорий
  categories?: { id: string; name: string }[];
  // вариант 2: бэк отдаёт только id категорий
  categoryIds?: string[];
  avatarUrl?: string | null;
};

export type ContractorUpdateInput = {
  companyName?: string;
  about?: string;
  /** Полная замена категорий */
  categoryIds?: string[];
};

export type Attachment = {
  id: string;
  filename: string;
  url: string;       // приходит с бэка
  mimetype?: string;
  size?: number;
  createdAt?: string;
  publicUrl?: string; // клиентское поле
};

/* ───────────────── Contractor Profile ───────────────── */

export async function getMyContractor(): Promise<ContractorProfile> {
  const { data } = await api.get("/api/v1/contractor-profile/me");
  return data;
}

/** PATCH /api/v1/contractor-profile/me — обновляет поля + может полностью заменить категории */
export async function updateMyContractor(
  payload: ContractorUpdateInput
): Promise<ContractorProfile> {
  const { data } = await api.patch("/api/v1/contractor-profile/me", payload);
  return data;
}

export async function deleteMyContractor(): Promise<void> {
  await api.delete("/api/v1/contractor-profile/me");
}

/* ───────────────── Categories for contractor ───────────────── */

export async function addContractorCategories(categoryIds: string[]): Promise<void> {
  await api.post("/api/v1/contractor-profile/me/categories", { categoryIds });
}

export async function removeContractorCategory(categoryId: string): Promise<void> {
  await api.delete(`/api/v1/contractor-profile/me/categories/${categoryId}`);
}

/* ───────────────── Contractor Attachments ─────────────────
   Swagger:
   POST   /attachments
   GET    /attachments
   GET    /attachments/{id}
   DELETE /attachments/{id}
*/

export async function listContractorAttachments(): Promise<Attachment[]> {
  const { data } = await api.get("/attachments");
  return (data as Attachment[]).map((a) => {
    const publicUrl = makePublicUrl(a.url) || a.url;
    return { ...a, url: publicUrl, publicUrl };
  });
}

export async function uploadContractorAttachment(file: File): Promise<Attachment> {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.post("/attachments", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  const att = data as Attachment;
  const publicUrl = makePublicUrl(att.url) || att.url;
  return { ...att, url: publicUrl, publicUrl };
}

export async function getContractorAttachment(id: string): Promise<Attachment> {
  const { data } = await api.get(`/attachments/${id}`);
  const att = data as Attachment;
  const publicUrl = makePublicUrl(att.url) || att.url;
  return { ...att, url: publicUrl, publicUrl };
}

export async function deleteContractorAttachment(id: string): Promise<void> {
  await api.delete(`/attachments/${id}`);
}

/* ───────────────── User Avatar (согласно Swagger /api/v1/users/...) ─────────────────
   POST   /api/v1/users/me/avatar         (multipart/form-data: file)
   DELETE /api/v1/users/me/avatar
   GET    /api/v1/users/{userId}/avatar/download  (возвращает файл; можно использовать как src)
*/

/** Полный URL для загрузки аватара конкретного userId, пригодный как src у <img> */
export function userAvatarDownloadUrl(userId: string): string {
  const base = (API_BASE || "").replace(/\/+$/, "");
  return `${base}/api/v1/users/${userId}/avatar/download`;
}

export async function uploadMyAvatar(file: File): Promise<void> {
  const form = new FormData();
  form.append("file", file);
  await api.post("/api/v1/users/me/avatar", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
}

export async function deleteMyAvatar(): Promise<void> {
  await api.delete("/api/v1/users/me/avatar");
}
