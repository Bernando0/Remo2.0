"use client";
import { api } from "@/lib/api";
import { makePublicUrl } from "@/lib/contractor";

export type ContractorListItem = {
  id: string;
  name?: string;
  companyName?: string;
  about?: string;
  cityId?: string;
  citySlug?: string;
  cityName?: string;
  avatarUrl?: string;
  categoryIds?: string[];
  categories?: { id: string; name: string }[];
};

export async function searchContractors(params: {
  cityId?: string;
  citySlug?: string;
  take?: number;
  cursor?: string;
}): Promise<ContractorListItem[]> {
  const { data } = await api.get("/api/v1/search/contractors", { params });
  const items = Array.isArray(data?.items) ? data.items : data;
  return (items as any[]).map(normalizeContractor);
}

function extractCategoryIds(raw: any): string[] {
  const ids =
    raw?.categoryIds ??
    raw?.categoriesIds ??
    raw?.categories_id ??
    raw?.categoriesId ??
    raw?.categories?.map?.((x: any) => x?.id ?? x?.categoryId ?? x?.value);
  if (!ids) return [];
  return (Array.isArray(ids) ? ids : [ids]).map((x: any) => String(x)).filter(Boolean);
}

function extractCategoriesWithNames(raw: any): { id: string; name: string }[] | undefined {
  if (!Array.isArray(raw?.categories)) return undefined;
  const arr = raw.categories
    .map((it: any) => {
      const id = it?.id ?? it?.categoryId ?? it?.value;
      const name = it?.name ?? it?.title;
      if (!id || !name) return null;
      return { id: String(id), name: String(name) };
    })
    .filter(Boolean) as { id: string; name: string }[];
  return arr.length ? arr : undefined;
}

function normalizeContractor(raw: any): ContractorListItem {
  const avatarRaw =
    raw?.avatarUrl ?? raw?.avatar ?? raw?.user?.avatarUrl ?? raw?.profile?.avatarUrl;
  return {
    id: String(raw?.id ?? raw?.contractorId ?? raw?.userId ?? crypto.randomUUID()),
    name:
      raw?.name ??
      raw?.fullName ??
      raw?.displayName ??
      raw?.companyName ??
      raw?.user?.name,
    companyName: raw?.companyName,
    about: raw?.about ?? raw?.bio ?? raw?.description,
    cityId: raw?.cityId ?? raw?.city?.id ?? raw?.location?.cityId,
    citySlug: raw?.citySlug ?? raw?.city?.slug,
    cityName: raw?.cityName ?? raw?.city?.nameRu ?? raw?.city?.name ?? raw?.location?.cityName,
    avatarUrl: avatarRaw ? makePublicUrl(String(avatarRaw)) : undefined,
    categoryIds: extractCategoryIds(raw),
    categories: extractCategoriesWithNames(raw),
  };
}
