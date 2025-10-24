// src/lib/categories.ts
"use client";
import { api } from "@/lib/api";

export type Category = {
  id: string;
  name?: string | null;
  title?: string | null;
  nameRu?: string | null;
  slug?: string | null;
};

export async function fetchCategories(): Promise<Category[]> {
  const { data } = await api.get("/api/v1/categories");
  if (Array.isArray(data)) return data as Category[];
  return (data?.items ?? data?.data ?? []) as Category[];
}
