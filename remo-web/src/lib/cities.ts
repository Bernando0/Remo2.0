// src/lib/cities.ts
"use client";
import { api } from "@/lib/api";

export type City = {
  id: string;
  nameRu?: string;
  nameKk?: string;
  nameEn?: string;
  slug?: string;
};

export async function fetchCities(params?: { take?: number; sortBy?: "nameRu"|"nameKk"|"nameEn"|"slug" }) {
  const { data } = await api.get("/api/v1/cities", {
    params: { take: params?.take ?? 100, sortBy: params?.sortBy ?? "nameRu" },
  });
  if (Array.isArray(data)) return data as City[];
  return (data?.items ?? data?.data ?? []) as City[];
}
