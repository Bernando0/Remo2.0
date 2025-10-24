// app/(dashboard)/projects/page.tsx
"use client";

import { useQuery } from "@tanstack/react-query";
import { listMyProjects, type Project } from "@/lib/projects";
import { fetchCities, type City } from "@/lib/cities";
import { ProjectCard } from "@/components/ProjectCard";

export default function MyProjectsPage() {
  const { data: projects = [], isLoading } = useQuery<Project[]>({
    queryKey: ["my-projects", { status: "OPEN" }],
    queryFn: () => listMyProjects({ status: "OPEN", take: 20 }),
  });

  // Подтянем справочник городов
  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["cities", { take: 100 }],
    queryFn: () => fetchCities({ take: 100 }),
    staleTime: 5 * 60 * 1000,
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
    return (
      <div className="text-center py-12 text-neutral-600">
        Нет проектов по фильтрам.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Мои проекты</h1>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {projects.map((p) => {
          const cityText =
            typeof (p as any).city === "object"
              ? ((p as any).city?.nameRu || (p as any).city?.nameEn || (p as any).city?.slug || (p as any).city?.id)
              : cityNameById((p as any).cityId) || ((p as any).city ?? "");

          const pt = (p as any).propertyType as string | undefined;
          const area = (p as any).area as number | undefined;
          const budget = (p as any).budgetEstimated as number | undefined;
          const photos = (p as any).photos as string[] | undefined;
          const description = (p as any).description as string | undefined;

          return (
            <ProjectCard
              key={p.id}
              id={p.id}
              title={p.title}
              description={description}
              city={cityText}
              budget={budget}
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