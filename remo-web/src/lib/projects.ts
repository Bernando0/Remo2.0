"use client";
import { api } from "@/lib/api";

export type ProjectId = string;

export type Project = {
  id: string;
  title: string;
  description?: string | null;
  cityId?: string | null;
  clientId?: string | null;

  // старый формат
  categoryIds?: string[];
  categories?: Array<{ id: string; name?: string; title?: string; nameRu?: string; slug?: string }>;

  // новый формат (гибкий, бэкенд может прислать по-разному)
  services?: Array<{
    id?: string;
    serviceId?: string;
    service?: { id?: string; name: string; slug?: string; nameRu?: string; title?: string };
    categoryIds?: string[];
    categories?: Array<{ id: string; name?: string; nameRu?: string }>;
    selectedCategories?: Array<{ category: { id: string; name?: string; nameRu?: string } }>;
  }>;

  propertyType?: "APARTMENT" | "HOUSE" | "OFFICE" | "RETAIL" | "WAREHOUSE" | "OTHER" | null;
  area?: number | null;
  budgetEstimated?: number | null;
  coverAttachmentId?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type ProjectServiceInput = {
  serviceId: string;
  categoryIds: string[];
};

export type ProjectInput = {
  title: string;
  description: string;
  cityId: string; // REQUIRED
  clientId: string; // REQUIRED
  categoryIds: string[]; // REQUIRED (для обратной совместимости)
  services?: ProjectServiceInput[]; // Новый формат
  propertyType?: Project["propertyType"];
  area?: number;
  budgetEstimated?: number;
};

export type ProjectUpdate = {
  title?: string;
  description?: string;
  cityId?: string;
  clientId?: string;
  categoryIds?: string[];
  services?: ProjectServiceInput[];
  propertyType?: Project["propertyType"];
  area?: number;
  budgetEstimated?: number;
  coverAttachmentId?: string | null;
};

export type ProjectAttachment = {
  id: string;
  url: string;
  filename?: string;
  mimetype?: string;
  size?: number;
  sortOrder?: number;
  createdAt?: string;
};

/* ───────── helpers ───────── */

function stripForCreate<T extends Record<string, any>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (typeof v === "string" && v.trim() === "") continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[k as keyof T] = v as any;
  }
  return out;
}

function stripForPatch<T extends Record<string, any>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (v === null) continue; // не шлём null в PATCH, чтобы не ловить 400
    if (typeof v === "string" && v.trim() === "") continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[k as keyof T] = v as any;
  }
  return out;
}

/* ───────── LIST (мои проекты) ───────── */

export async function listMyProjects(params?: {
  status?: string;
  cursor?: string;
  take?: number;
}): Promise<Project[]> {
  const { data } = await api.get("/projects", {
    params: { mine: "true", ...(params ?? {}) },
  });
  if (Array.isArray(data)) return data as Project[];
  if (data?.items) return data.items as Project[];
  return [];
}

/* ───────── CRUD ───────── */

export async function createProject(payload: ProjectInput): Promise<Project> {
  if (!payload.clientId) throw new Error("createProject: clientId is required");
  if (!payload.cityId) throw new Error("createProject: cityId is required");
  if (!payload.title?.trim()) throw new Error("createProject: title is required");
  if (!payload.description?.trim()) throw new Error("createProject: description is required");
  if (!Array.isArray(payload.categoryIds) || payload.categoryIds.length === 0) {
    throw new Error("createProject: categoryIds must be non-empty array");
  }

  const clean = stripForCreate({
    ...payload,
    propertyType: payload.propertyType || undefined,
    area: typeof payload.area === "number" ? payload.area : undefined,
    budgetEstimated: typeof payload.budgetEstimated === "number" ? payload.budgetEstimated : undefined,
  });

  const { data } = await api.post("/projects", clean);
  return data;
}

/**
 * Нормализуем ответ API:
 * - вытащим categoryIds из services.selectedCategories / services.categories / services.categoryIds
 * - если categoryIds пуст, заполним из корневого categories
 * - дополнительно приведём элементы services к виду с заполненными categoryIds (не ломаем исходные поля)
 */
export async function getProject(projectId: ProjectId): Promise<Project> {
  const { data } = await api.get(`/projects/${projectId}`);

  const allCatIds = new Set<string>();

  // 1) извлекаем из services (учитываем все варианты схемы)
  if (Array.isArray(data.services)) {
    data.services = data.services.map((s: any) => {
      let catIds: string[] = [];

      if (Array.isArray(s.categoryIds) && s.categoryIds.length) {
        catIds = s.categoryIds.slice();
      } else if (Array.isArray(s.categories) && s.categories.length) {
        catIds = s.categories.map((c: any) => c?.id).filter(Boolean);
      } else if (Array.isArray(s.selectedCategories) && s.selectedCategories.length) {
        catIds = s.selectedCategories
          .map((x: any) => x?.category?.id)
          .filter(Boolean);
      }

      catIds.forEach((id: string) => allCatIds.add(id));

      // дополним для удобства вызовов в UI
      if (!Array.isArray(s.categoryIds) || s.categoryIds.length === 0) {
        s.categoryIds = catIds;
      }

      return s;
    });
  }

  // 2) если categoryIds пусты/не массив — заполняем из services или из корневого categories
  const hasValidCategoryIds = Array.isArray(data.categoryIds) && data.categoryIds.length > 0;

  if (!hasValidCategoryIds && allCatIds.size > 0) {
    data.categoryIds = Array.from(allCatIds);
  }

  if ((!Array.isArray(data.categoryIds) || data.categoryIds.length === 0) && Array.isArray(data.categories)) {
    const fromRoot = data.categories.map((c: any) => c?.id).filter(Boolean);
    if (fromRoot.length) data.categoryIds = fromRoot;
  }

  return data;
}

export async function updateProject(projectId: ProjectId, payload: ProjectUpdate): Promise<Project> {
  const clean = stripForPatch({
    ...payload,
    propertyType: payload.propertyType || undefined,
    area: typeof payload.area === "number" ? payload.area : undefined,
    budgetEstimated: typeof payload.budgetEstimated === "number" ? payload.budgetEstimated : undefined,
  });

  const { data } = await api.patch(`/projects/${projectId}`, clean);
  return data;
}

export async function deleteProject(projectId: ProjectId): Promise<void> {
  await api.delete(`/projects/${projectId}`);
}

/* ───────── Attachments ───────── */

export async function uploadProjectAttachment(
  projectId: ProjectId,
  file: File,
  sortOrder?: number
): Promise<ProjectAttachment> {
  const form = new FormData();
  form.append("file", file);
  if (typeof sortOrder === "number") form.append("sortOrder", String(sortOrder));
  const { data } = await api.post(`/projects/${projectId}/attachments/upload`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function listProjectAttachments(projectId: ProjectId): Promise<ProjectAttachment[]> {
  const { data } = await api.get(`/projects/${projectId}/attachments`);
  return data;
}

export async function setProjectCover(projectId: ProjectId, attachmentId: string): Promise<Project> {
  const { data } = await api.patch(`/projects/${projectId}/cover/${attachmentId}`);
  return data;
}

export async function deleteProjectAttachment(projectId: ProjectId, attachmentId: string): Promise<void> {
  await api.delete(`/projects/${projectId}/attachments/${attachmentId}`);
}
