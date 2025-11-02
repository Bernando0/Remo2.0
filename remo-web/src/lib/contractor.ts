"use client";
import { api } from "@/lib/api";

/* ───────────────── Base URLs & URL helpers ───────────────── */

const API_BASE =
  (api?.defaults?.baseURL as string | undefined) ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE ||
  "";

const UPLOADS_BASE = process.env.NEXT_PUBLIC_UPLOADS_BASE_URL || API_BASE;

export function makePublicUrl(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  try {
    if (/^https?:\/\//i.test(raw)) {
      if (!UPLOADS_BASE) return raw;
      const u = new URL(raw);
      const base = new URL(UPLOADS_BASE);
      if (["localhost", "127.0.0.1", "::1"].includes(u.hostname)) {
        u.protocol = base.protocol;
        u.host = base.host;
        return u.toString();
      }
      return raw;
    }
    const base = (UPLOADS_BASE || "").replace(/\/+$/, "");
    const path = raw.replace(/^\/+/, "");
    return `${base}/${path}`;
  } catch {
    return raw || undefined;
  }
}

export function withPublicUrl<T extends { url?: string | null }>(
  obj: T
): T & { publicUrl?: string } {
  const publicUrl = makePublicUrl(obj.url || undefined);
  return { ...obj, publicUrl };
}

/* ───────────────── Types ───────────────── */

export type ContractorServiceLink = {
  serviceId: string;
  categoryIds?: string[];
  service?: { id: string; name: string; slug?: string };
};

export type ContractorProfile = {
  id: string;
  userId: string;
  companyName?: string;
  about?: string;
  categories?: { id: string; name: string }[];
  categoryIds?: string[];
  services?: ContractorServiceLink[];
  avatarUrl?: string | null;
  city?: any;
  cityId?: string | number | null;
};

export type ContractorUpdateInput = {
  contractorId?: string;
  companyName?: string;
  about?: string;
  categoryIds?: string[];
  services?: Array<{ serviceId: string; categoryIds?: string[] }>;
  coverAttachmentId?: string;
  cityId?: string | number;
};

export type Attachment = {
  id: string;
  filename: string;
  url: string;
  mimetype?: string;
  size?: number;
  createdAt?: string;
  publicUrl?: string;
};

export type PublicContractorProfile = {
  id: string;
  userId: string;
  companyName?: string;
  about?: string;
  categories?: { id: string; name: string }[];
  categoryIds?: string[];
  services?: ContractorServiceLink[];
  avatarUrl?: string | null;
  city?: any;
  cityName?: string;
  rating?: number;
  reviewsCount?: number;
  completedProjectsCount?: number;
  attachments?: Attachment[];
};

/* ───────────────── Helpers ───────────────── */

function collectCategoryIds(data: any): string[] {
  const set = new Set<string>();
  if (Array.isArray(data?.categoryIds))
    data.categoryIds.forEach((id: string) => id && set.add(String(id)));
  if (Array.isArray(data?.services)) {
    for (const svc of data.services)
      if (Array.isArray(svc?.categoryIds))
        svc.categoryIds.forEach((id: string) => id && set.add(String(id)));
  }
  if (Array.isArray(data?.categories))
    for (const cat of data.categories) if (cat?.id) set.add(String(cat.id));
  return Array.from(set);
}

function normalizeCityId(
  cityId?: string | number | null
): string | number | undefined {
  if (cityId === null || cityId === undefined || cityId === "") return undefined;
  if (typeof cityId === "string" && /^[0-9]+$/.test(cityId)) return Number(cityId);
  return cityId as any;
}

function stripUndefined<T extends Record<string, any>>(
  obj: T
): Partial<T> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

/* ───────────────── Contractor Profile ───────────────── */

export async function getMyContractor(): Promise<ContractorProfile> {
  const { data } = await api.get("/api/v1/contractor-profile/me");
  const attachments = Array.isArray(data?.attachments)
    ? data.attachments.map((a: any) => ({ ...a, url: a?.url ?? a?.path ?? null }))
    : [];
  const rawAvatar: string | null =
    data?.avatarUrl ??
    data?.user?.avatarUrl ??
    (attachments.find((a: any) => !!a?.url)?.url ?? null);
  const avatarUrl = rawAvatar ? makePublicUrl(rawAvatar) ?? rawAvatar : null;
  const categoryIds = collectCategoryIds(data);
  return { ...data, avatarUrl, categoryIds } as ContractorProfile;
}

export async function updateMyContractor(
  payload: ContractorUpdateInput
): Promise<ContractorProfile> {
  // Бэку нужны СТРОКИ. Приводим, фильтруем пустое.
  const str = (v: unknown) =>
    v === null || v === undefined ? undefined : String(v);
  const strArr = (arr?: (string | number)[]) =>
    Array.isArray(arr) ? arr.map((x) => String(x)).filter(Boolean) : undefined;

  const services =
    Array.isArray(payload.services) && payload.services.length
      ? payload.services.map((s) => ({
          serviceId: String(s.serviceId),
          categoryIds: strArr(s.categoryIds) ?? [],
        }))
      : undefined;

  // тело РОВНО по схеме + contractorId (из твоего примера)
  const body: any = {
    contractorId: str(payload.contractorId),         // <- новинка
    companyName: payload.companyName?.trim() || undefined,
    about: payload.about?.trim() || undefined,
    categoryIds: strArr(payload.categoryIds) ?? undefined,
    services: services ?? undefined,
  };

  const { data } = await api.patch("/api/v1/contractor-profile/me", body);

  const categoryIds = collectCategoryIds(data);
  const rawAvatar = data?.avatarUrl ?? data?.user?.avatarUrl ?? null;
  return {
    ...data,
    avatarUrl: rawAvatar ? makePublicUrl(rawAvatar) ?? rawAvatar : null,
    categoryIds,
  };
}


export async function deleteMyContractor(): Promise<void> {
  await api.delete(`/api/v1/contractor-profile/me`);
}

export async function getContractorProfile(
  contractorId: string
): Promise<PublicContractorProfile> {
  const { data } = await api.get(
    `/api/v1/contractor-profile/profile/${contractorId}`
  );
  const attachments = Array.isArray(data?.attachments)
    ? data.attachments.map((a: any) => {
        const raw = a?.url ?? a?.path ?? null;
        const publicUrl = raw ? makePublicUrl(raw) ?? raw : undefined;
        return { ...a, url: raw, publicUrl } as Attachment;
      })
    : [];
  const rawAvatar: string | null =
    data?.avatarUrl ??
    data?.user?.avatarUrl ??
    (attachments.find((a) => !!a.publicUrl)?.publicUrl ||
      attachments.find((a) => !!a.url)?.url) ??
    null;
  const avatarUrl = rawAvatar ? makePublicUrl(rawAvatar) ?? rawAvatar : null;
  const categoryIds = collectCategoryIds(data);
  return { ...data, avatarUrl, attachments, categoryIds } as PublicContractorProfile;
}

/* ───────────────── Attachments (GLOBAL) ───────────────── */

const ATTACHMENTS_BASE = "/attachments";

/** Список всех моих вложений (скоуп бэка — текущий пользователь/исполнитель) */
export async function listContractorAttachments(): Promise<Attachment[]> {
  const { data } = await api.get(ATTACHMENTS_BASE);
  return (data as Attachment[]).map((a) => ({
    ...a,
    publicUrl: makePublicUrl(a.url) || a.url,
  }));
}

/** Загрузка вложения (multipart/form-data) */
export async function uploadContractorAttachment(file: File): Promise<Attachment> {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.post(ATTACHMENTS_BASE, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  const att = data as Attachment;
  const publicUrl = makePublicUrl(att.url);
  return { ...att, publicUrl: publicUrl || att.url };
}

/** Получить одно вложение по id */
export async function getContractorAttachment(id: string): Promise<Attachment> {
  const { data } = await api.get(`${ATTACHMENTS_BASE}/${id}`);
  const att = data as Attachment;
  return { ...att, publicUrl: makePublicUrl(att.url) || att.url };
}

/** Удалить вложение по id */
export async function deleteContractorAttachment(id: string): Promise<void> {
  await api.delete(`${ATTACHMENTS_BASE}/${id}`);
}

/* ───────────────── Attachments (PUBLIC profile by id) ─────────────────
   В вашем списке эндпоинтов публичного роута вида
   GET /contractor-profile/{id}/attachments НЕТ.
   Если такой роут всё же существует, раскомментируйте и используйте его.
   Пока возвращаем пустой список.
----------------------------------------------------------------------- */

export async function getContractorAttachments(contractorId: string): Promise<Attachment[]> {
  // TODO: если на бэке появится публичный эндпоинт, добавьте его здесь.
  console.warn(
    "getContractorAttachments: публичный эндпоинт не задокументирован. Возвращаю пустой список."
  );
  return [];
}

/* ───────────────── Avatar ───────────────── */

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

export async function setMyAvatarUrl(avatarUrl: string): Promise<void> {
  await api.post("/api/v1/users/me/avatar-url", { avatarUrl });
}

export async function deleteMyAvatar(): Promise<void> {
  await api.delete("/api/v1/users/me/avatar");
}

export function mapToProjectServices(
  selected: Record<string, string[]>
): Array<{ serviceId: string; categoryIds?: string[] }> {
  return Object.entries(selected)
    .map(([serviceId, categoryIds]) => ({
      serviceId,
      categoryIds: categoryIds?.length ? categoryIds : undefined,
    }))
    .filter((x) => !!x.serviceId);
}
