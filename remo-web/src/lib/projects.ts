// src/lib/projects.ts
"use client";
import { api } from "@/lib/api";

export type ProjectId = string;

export type Project = {
  id: string;
  title: string;
  description?: string | null;
  cityId?: string | null;
  clientId?: string | null;
  categoryIds?: string[];
  propertyType?: "APARTMENT"|"HOUSE"|"OFFICE"|"RETAIL"|"WAREHOUSE"|"OTHER" | null;
  area?: number | null;
  budgetEstimated?: number | null;
  coverAttachmentId?: string | null;
  createdAt?: string;
  updatedAt?: string;
  // на некоторых ответах может прийти уже categories: [{ id, name... }]
  categories?: Array<{ id: string; name?: string; title?: string; nameRu?: string; slug?: string }>;
};

export type ProjectInput = {
  title: string;
  description: string;
  cityId: string;                    // REQUIRED
  clientId: string;                  // REQUIRED
  categoryIds: string[];             // REQUIRED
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

export async function getProject(projectId: ProjectId): Promise<Project> {
  const { data } = await api.get(`/projects/${projectId}`);
  return data;
}

export async function updateProject(projectId: ProjectId, payload: ProjectUpdate): Promise<Project> {
  const clean = stripForPatch({
    ...payload,
    propertyType: payload.propertyType || undefined, // "" -> undefined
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
  const { data } = await api.post(
    `/projects/${projectId}/attachments/upload`,
    form,
    { headers: { "Content-Type": "multipart/form-data" } }
  );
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
