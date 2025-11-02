"use client";

import { useQuery } from "@tanstack/react-query";
import { listMyProjects, type Project } from "@/lib/projects";
import { fetchCities, type City } from "@/lib/cities";
import { ProjectCard } from "@/components/ProjectCard";

/** Достаём ЧЕЛОВЕКОЧИТАЕМЫЕ названия категорий из любых схем проекта */
function extractProjectCategoryNames(p: any): string[] {
  const bag = new Set<string>();

  // 1) Новый формат: services[]
  if (Array.isArray(p?.services)) {
    for (const s of p.services) {
      // 1.1 services[].categories[]
      if (Array.isArray(s?.categories)) {
        for (const c of s.categories) {
          const name =
            (typeof c === "string" && c) ||
            c?.nameRu || c?.name || c?.title || c?.slug || "";
          if (name) bag.add(String(name));
        }
      }
      // 1.2 services[].selectedCategories[].category
      if (Array.isArray(s?.selectedCategories)) {
        for (const sc of s.selectedCategories) {
          const c = sc?.category;
          const name =
            (typeof c === "string" && c) ||
            c?.nameRu || c?.name || c?.title || c?.slug || "";
          if (name) bag.add(String(name));
        }
      }
      // 1.3 есть только categoryIds → как мягкий фоллбэк добавим название услуги
      if (Array.isArray(s?.categoryIds) && s.categoryIds.length &&
          !s?.categories && !s?.selectedCategories) {
        const svcName =
          s?.service?.nameRu || s?.service?.name ||
          s?.service?.title || s?.service?.slug || "";
        if (svcName) bag.add(String(svcName));
      }
    }
  }

  // 2) Корневые categories (если есть)
  if (bag.size === 0 && Array.isArray(p?.categories)) {
    for (const c of p.categories) {
      const name =
        (typeof c === "string" && c) ||
        c?.nameRu || c?.name || c?.title || c?.slug || "";
      if (name) bag.add(String(name));
    }
  }

  // 3) Только categoryIds на корне → соберём имена услуг как суррогаты
  if (bag.size === 0 && Array.isArray(p?.categoryIds) && Array.isArray(p?.services)) {
    for (const s of p.services) {
      const svcName =
        s?.service?.nameRu || s?.service?.name ||
        s?.service?.title || s?.service?.slug || "";
      if (svcName) bag.add(String(svcName));
    }
  }

  return Array.from(bag);
}

export default function MyProjectsPage() {
  const { data: projects = [], isLoading } = useQuery<Project[]>({
    queryKey: ["my-projects", { status: "OPEN" }],
    queryFn: () => listMyProjects({ status: "OPEN", take: 20 }),
  });

  // Справочник городов
  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["cities", { take: 100 }],
    queryFn: () => fetchCities({ take: 100 }),
    staleTime: 5 * 60_000,
  });

  const cityNameById = (id?: string | null) => {
    if (!id) return "";
    const c = cities.find((x) => String(x.id) === String(id));
    return c?.nameRu || c?.nameEn || c?.slug || String(id);
  };

  if (isLoading) {
    return <div className="text-center py-12 text-neutral-500">Загрузка…</div>;
  }
  if (!projects.length) {
    return <div className="text-center py-12 text-neutral-600">Нет проектов.</div>;
  }

  return (
    <div className="space-y-6">
      <header><h1 className="text-2xl font-semibold">Мои проекты</h1></header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4">
        {projects.map((p) => {
          const cityText =
            typeof (p as any).city === "object"
              ? ((p as any).city?.nameRu || (p as any).city?.nameEn || (p as any).city?.slug || (p as any).city?.id)
              : cityNameById((p as any).cityId) || ((p as any).city ?? "");

          const pt = (p as any).propertyType as string | undefined;
          const area = (p as any).area as number | undefined;
          const budget = (p as any).budgetEstimated as number | undefined;
          const description = (p as any).description as string | undefined;

          // Главное: берём имена категорий из всех возможных структур
          const categoryNames = extractProjectCategoryNames(p);

          // Фото из разных полей
          const photos: string[] =
            ((p as any)?.photos as string[] | undefined) ??
            ((p as any)?.attachments?.map((a: any) => a?.url).filter(Boolean) ?? []);

          return (
            <ProjectCard
              key={p.id}
              id={p.id}
              title={p.title}
              description={description}
              city={cityText}
              budget={budget}
              categories={categoryNames}
              photos={photos}
              propertyType={pt}
              area={area}
            />
          );
        })}
      </div>
    </div>
  );
}
