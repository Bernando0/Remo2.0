// src/lib/favorites.ts
"use client";

import { api } from "@/lib/api";

/** ───────── Types ───────── */
export type FavoriteProject = {
  id: string;               // projectId
  title?: string | null;
  description?: string | null;
  photos?: string[];        // массив строк-URLов
  categories?: string[];
  budget?: number | null;
  created?: string;         // когда добавили в избранное (если бэкенд вернёт)
};

export type FavoriteContractor = {
  id: string;               // contractorId
  name?: string | null;
  companyName?: string | null;
  avatarUrl?: string | null;
  categories?: string[];
  rating?: number | null;
  created?: string;
};

export type ListArgs = {
  take?: number;
  cursor?: string | null;
};

/** ───────── Helpers ───────── */
const isAbs = (u?: string | null) => !!u && /^https?:\/\//i.test(u || "");
export const makeUrl = (u?: string | null) =>
  !u
    ? ""
    : isAbs(u)
    ? (u as string)
    : `${
        process.env.NEXT_PUBLIC_FILES_BASE_URL ||
        `http://${process.env.NEXT_PUBLIC_API_HOST ?? "185.47.167.143"}:${process.env.NEXT_PUBLIC_API_PORT ?? "3005"}`
      }${u.startsWith("/") ? "" : "/"}${u}`;

/** ───────── Projects: add/remove/list ───────── */
export async function addProjectToFavorites(projectId: string): Promise<void> {
  await api.post("/favorites", { projectId });
}
export async function removeProjectFromFavorites(projectId: string): Promise<void> {
  await api.delete(`/favorites/${projectId}`);
}
export async function listFavoriteProjects(args: ListArgs = {}): Promise<{
  items: FavoriteProject[];
  nextCursor?: string | null;
}> {
  const { data } = await api.get("/favorites", {
    params: { take: args.take ?? 20, cursor: args.cursor ?? undefined },
  });

  // Бэкенд может вернуть массив проектов или объектов вида { project, created }
  const rows: any[] = Array.isArray(data?.items ?? data) ? (data.items ?? data) : [];
  const items: FavoriteProject[] = rows.map((r) => {
    const p = r?.project ?? r;
    const photos: string[] =
      (p?.photos as string[] | undefined) ??
      ((p?.attachments || []).map((a: any) => a?.url).filter(Boolean) as string[]);

    return {
      id: String(p?.id),
      title: p?.title ?? null,
      description: p?.description ?? null,
      photos,
      categories:
        (p?.categories as string[] | undefined) ??
        ((p?.services || [])
          .flatMap((s: any) => [
            s?.service?.name,
            ...(s?.categories || []).map((c: any) => c?.name),
            ...(s?.selectedCategories || []).map((sc: any) => sc?.category?.name),
          ])
          .filter(Boolean)) ??
        [],
      budget: p?.budget || p?.budgetEstimated || null,
      created: r?.created ?? p?.createdAt ?? undefined,
    };
  });

  return { items, nextCursor: data?.nextCursor ?? null };
}

/** ───────── Contractors: add/remove/list ───────── */
export async function addContractorToFavorites(contractorId: string): Promise<void> {
  await api.post(`/favorites/contractor/${contractorId}`);
}
export async function removeContractorFromFavorites(contractorId: string): Promise<void> {
  await api.delete(`/favorites/contractor/${contractorId}`);
}
export async function listFavoriteContractors(args: ListArgs = {}): Promise<{
  items: FavoriteContractor[];
  nextCursor?: string | null;
}> {
  // В Swagger опечатка: /favorites/contactors
  const { data } = await api.get("/favorites/contactors", {
    params: { take: args.take ?? 20, cursor: args.cursor ?? undefined },
  });

  const rows: any[] = Array.isArray(data?.items ?? data) ? (data.items ?? data) : [];
  const items: FavoriteContractor[] = rows.map((r) => {
    const c = r?.contractor ?? r;
    return {
      id: String(c?.id),
      name: c?.name ?? null,
      companyName: c?.companyName ?? null,
      avatarUrl: c?.avatarUrl ?? c?.user?.avatarUrl ?? null,
      categories:
        (c?.categories || []).map((x: any) => x?.name).filter(Boolean) ??
        (c?.categoryNames as string[] | undefined) ??
        [],
      rating: c?.rating ?? null,
      created: r?.created ?? c?.createdAt ?? undefined,
    };
  });

  return { items, nextCursor: data?.nextCursor ?? null };
}
