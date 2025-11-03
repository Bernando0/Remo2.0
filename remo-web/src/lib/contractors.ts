// src/lib/contractors.ts
"use client";
import { api } from "@/lib/api";

/* ---------------- helpers: делаем публичные URL ---------------- */
const API_BASE =
  (api?.defaults?.baseURL as string | undefined) ||
  process.env.NEXT_PUBLIC_API_BASE ||
  "";

const UPLOADS_BASE =
  process.env.NEXT_PUBLIC_UPLOADS_BASE_URL ||
  API_BASE;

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

/* ---------------- types ---------------- */
export type ContractorListItem = {
  id: string;
  name?: string;
  companyName?: string;
  about?: string;
  cityName?: string;
  city?: { id?: string; slug?: string; name?: string; nameRu?: string } | string;
  avatarUrl?: string;
  rating?: number | null;
  reviewsCount?: number | null;
  categories?: { id: string; name: string }[];
  categoryIds?: string[];
  services?: any[]; // Добавляем для передачи в компоненты
};

/* ---------------- НОРМАЛАЙЗЕР (переиспользуем везде) ---------------- */
export function normalizeContractorListItem(x: any): ContractorListItem {
  const cityObj =
    x.city ??
    (x.cityId || x.citySlug || x.cityName
      ? {
          id: x.cityId,
          slug: x.citySlug,
          name: x.cityName,
          nameRu: x.city?.nameRu,
        }
      : undefined);

  // Аватар: x.avatarUrl, x.user?.avatarUrl, либо оставь undefined
  const rawAvatar = x.avatarUrl ?? x.user?.avatarUrl ?? null;
  const avatar = makePublicUrl(rawAvatar);

  // Собираем categoryIds из всех возможных источников
  const categoryIdsSet = new Set<string>();
  
  // 1) Из старого формата categoryIds
  if (Array.isArray(x.categoryIds)) {
    x.categoryIds.forEach((id: any) => categoryIdsSet.add(String(id)));
  }
  
  // 2) Из services.selectedCategories (новый формат с бэка)
  if (Array.isArray(x.services)) {
    x.services.forEach((svc: any) => {
      if (Array.isArray(svc.selectedCategories)) {
        svc.selectedCategories.forEach((sc: any) => {
          if (sc.categoryId) categoryIdsSet.add(String(sc.categoryId));
        });
      }
      // Также из categories если есть
      if (Array.isArray(svc.categories)) {
        svc.categories.forEach((cat: any) => {
          if (cat.id) categoryIdsSet.add(String(cat.id));
        });
      }
    });
  }

  // 3) Из старого формата categories
  const categories =
    (x.categories ?? x.categoryList ?? [])
      .map((c: any) => ({
        id: String(c.id ?? c.categoryId ?? ""),
        name: String(c.name ?? c.title ?? ""),
      }))
      .filter((c: any) => c.id && c.name) || [];
  
  categories.forEach((c: any) => {
    if (c.id) categoryIdsSet.add(String(c.id));
  });

  const categoryIds = Array.from(categoryIdsSet);

  return {
    id: String(x.id ?? x.contractorId ?? x.userId ?? ""),
    name: x.name ?? x.user?.name ?? x.title ?? undefined,
    companyName: x.companyName ?? undefined,
    about: x.about ?? x.bio ?? x.description ?? "",
    cityName: x.cityName ?? x.city?.nameRu ?? x.city?.name ?? undefined,
    city: cityObj,
    avatarUrl: avatar,
    rating: typeof x.rating === "number" ? x.rating : null,
    reviewsCount: typeof x.reviewsCount === "number" ? x.reviewsCount : null,
    categories: categories.length > 0 ? categories : undefined,
    categoryIds: categoryIds.length > 0 ? categoryIds : undefined,
    services: x.services, // Передаем services для дальнейшей обработки
  };
}

/* ---------------- list/search (каталог исполнителей) ---------------- */
export async function searchContractors(params?: {
  cityId?: string;
  citySlug?: string;
  take?: number;
  cursor?: string;
}): Promise<ContractorListItem[]> {
  const { data } = await api.get("/api/v1/search/contractors", { params });
  const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
  return items.map(normalizeContractorListItem);
}