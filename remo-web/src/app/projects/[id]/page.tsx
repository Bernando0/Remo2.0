// app/projects/[id]/page.tsx
"use client";

import { useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  getProject,
  listProjectAttachments,
  type Project,
  type ProjectAttachment,
} from "@/lib/projects";
import { fetchCategories, type Category } from "@/lib/categories";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/stores/auth";
import { ContactButton } from "@/components/chat/ContactButton";
import RecommendedContractors from "./RecommendedContractors";
import { useProjectActivity } from "@/stores/projectActivity";

const makePublicUrl = (u?: string | null) => {
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  const base = process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE || "";
  return `${base}${u.startsWith("/") ? "" : "/"}${u}`;
};

function pickCatName(c: any): string | null {
  return c?.name ?? c?.title ?? c?.nameRu ?? c?.nameEn ?? c?.slug ?? null;
}

const PROPERTY_LABEL: Record<string, string> = {
  APARTMENT: "Квартира",
  HOUSE: "Дом",
  OFFICE: "Офис",
  RETAIL: "Ритейл",
  WAREHOUSE: "Склад",
  OTHER: "Другое",
};

export default function ProjectViewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { me } = useAuth();
  const { markAsViewed } = useProjectActivity();

  useEffect(() => {
    if (id) markAsViewed(id);
  }, [id, markAsViewed]);

  const { data: project } = useQuery<Project>({
    queryKey: ["project", id],
    queryFn: () => getProject(id),
  });

  const { data: shots = [] } = useQuery<ProjectAttachment[]>({
    queryKey: ["project", id, "attachments"],
    queryFn: () => listProjectAttachments(id),
  });

  const { data: allCats = [] } = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const catNames = useMemo(() => {
    if (!project) return [] as string[];

    const direct = Array.isArray((project as any)?.categories)
      ? (project as any).categories.map((c: any) => pickCatName(c)).filter(Boolean)
      : [];

    if (direct.length) return direct as string[];

    const byId = new Map((allCats || []).map((c: any) => [String(c.id), pickCatName(c)]));
    const rawIds =
      (project as any)?.categoryIds ??
      (project as any)?.categoryIdList ??
      [];
    const ids = Array.isArray(rawIds) ? rawIds : [rawIds];
    return ids.map((cid: any) => byId.get(String(cid))).filter(Boolean) as string[];
  }, [project, allCats]);

  if (!project) return <div className="p-6">Загрузка…</div>;

  const role = me?.role;
  const isClient = role === "CLIENT";
  const isContractor = role === "CONTRACTOR";
  const ownerId = (project as any)?.clientId;
  const isOwner = isClient && ownerId && String(me?.id) === String(ownerId);

  const propertyType = (project as any)?.propertyType as string | undefined;
  const area = (project as any)?.area as number | undefined;
  const budgetEstimated = (project as any)?.budgetEstimated as number | undefined;
  const cityId = (project as any)?.cityId as string | undefined;

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-6">
      {/* Шапка */}
      <section className="relative rounded-2xl border bg-white p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold">{project.title}</h1>

            <div className="mt-2 flex flex-wrap gap-2 text-sm text-neutral-700">
              {cityId && (
                <span className="inline-flex items-center rounded-full border px-2 py-0.5 bg-neutral-50">
                  Город ID: {cityId}
                </span>
              )}
              {propertyType && (
                <span className="inline-flex items-center rounded-full border px-2 py-0.5 bg-neutral-50">
                  Тип: {PROPERTY_LABEL[propertyType] ?? propertyType}
                </span>
              )}
              {typeof area === "number" && (
                <span className="inline-flex items-center rounded-full border px-2 py-0.5 bg-neutral-50">
                  Площадь: {area} м²
                </span>
              )}
              {typeof budgetEstimated === "number" && (
                <span className="inline-flex items-center rounded-full border px-2 py-0.5 bg-neutral-50">
                  Бюджет: {budgetEstimated.toLocaleString("ru-RU")} ₸
                </span>
              )}
            </div>

            {project.description && (
              <p className="mt-4 leading-7 text-neutral-800 whitespace-pre-wrap">
                {project.description}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 shrink-0">
            {isOwner && (
              <Button variant="secondary" onClick={() => router.push(`/projects/${project.id}/edit`)}>
                Редактировать проект
              </Button>
            )}
            {isContractor && <ContactButton projectId={project.id} />}
          </div>
        </div>
      </section>

      {/* Категории */}
      <section className="rounded-2xl border bg-white p-5">
        <h2 className="font-medium mb-3">Категории</h2>
        {catNames.length ? (
          <div className="flex flex-wrap gap-2">
            {catNames.map((name) => (
              <span key={name} className="inline-flex items-center px-3 py-1 rounded-full border bg-white">
                {name}
              </span>
            ))}
          </div>
        ) : (
          <div className="text-sm text-neutral-500">Категории не указаны.</div>
        )}
      </section>

      {/* Фото */}
      <section className="rounded-2xl border bg-white p-5">
        <h3 className="font-medium mb-3">Фотографии</h3>
        {shots.length ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {shots.map((a) => (
              <figure key={a.id} className="relative">
                <img
                  src={makePublicUrl(a.url) || makePublicUrl(`/attachments/${a.id}`) || ""}
                  alt={a.filename || "Фото"}
                  className="w-full h-40 rounded-lg border object-cover"
                  loading="lazy"
                  decoding="async"
                />
              </figure>
            ))}
          </div>
        ) : (
          <div className="text-sm text-neutral-500">Пока нет фото.</div>
        )}
      </section>

      {/* Рекомендации для клиента */}
      {!isContractor && <RecommendedContractors projectId={project.id} />}
    </main>
  );
}
