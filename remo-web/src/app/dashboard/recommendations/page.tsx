"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
// import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { type Project, listProjectAttachments } from "@/lib/projects";
import { fetchCategories, type Category } from "@/lib/categories";
import { fetchServices, type Service } from "@/lib/services";
import { ProjectCard } from "@/components/ProjectCard";

async function searchProjects(params?: { cityId?: string; take?: number }): Promise<Project[]> {
  const { data } = await api.get("/projects", { params: params ?? {} });
  if (Array.isArray(data)) return data as Project[];
  if (data?.items) return data.items as Project[];
  return [];
}

const PROPERTY_TYPE_LABELS: Record<string, string> = {
  APARTMENT: "Квартира",
  HOUSE: "Дом",
  OFFICE: "Офис",
  RETAIL: "Коммерческое помещение",
  WAREHOUSE: "Склад",
  OTHER: "Другое",
};

/** Карточка проекта с загрузкой фото-вложений */
function ProjectCardWithPhotos({ project }: { project: Project }) {
  const { data: attachments = [] } = useQuery({
    queryKey: ["project", project.id, "attachments"],
    queryFn: () => listProjectAttachments(project.id),
    staleTime: 60_000,
  });

  const photoUrls: string[] = attachments.length
    ? attachments.slice(0, 3).map((a: any) => a?.url).filter(Boolean)
    : ((project as any)?.photos as string[] | undefined) ?? [];

  const displayCategories: Array<{ id?: string; name?: string; nameRu?: string }> = [];

  if (Array.isArray((project as any).categories)) {
    (project as any).categories.forEach((cat: any) => {
      if (typeof cat === "string") displayCategories.push({ name: cat, nameRu: cat });
      else if (cat) displayCategories.push(cat);
    });
  }
  if (Array.isArray((project as any).services)) {
    (project as any).services.forEach((s: any) => {
      if (Array.isArray(s.categories)) s.categories.forEach((cat: any) => cat && displayCategories.push(cat));
      if (Array.isArray(s.selectedCategories)) s.selectedCategories.forEach((sc: any) => sc?.category && displayCategories.push(sc.category));
    });
  }

  return (
    <ProjectCard
      id={project.id}
      title={project.title || `Проект #${project.id}`}
      description={project.description}
      cityId={project.cityId}
      budget={(project as any).budgetEstimated}
      categories={displayCategories}
      photos={photoUrls}
      propertyType={(project as any).propertyType}
    />
  );
}

type ServiceGroup = { serviceId?: string; service: string; categories: string[] };

export default function ProjectsPage() {
  const [cityId, setCityId] = useState<string>("");
  const [selectedCats, setSelectedCats] = useState<string[]>([]); // ФИЛЬТР — по ИМЕНАМ категорий
  const [selectedRoomTypes, setSelectedRoomTypes] = useState<string[]>([]);

  // Справочники (нужны только для fallback имён/связок)
  const { data: allCats = [] } = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: fetchCategories,
    staleTime: 5 * 60_000,
  });
  const { data: allServices = [] } = useQuery<Service[]>({
    queryKey: ["services"],
    queryFn: fetchServices,
    staleTime: 5 * 60_000,
  });

  // Проекты
  const projectsQ = useQuery({
    queryKey: ["projects", "public", cityId || null],
    queryFn: () => searchProjects({ cityId: cityId || undefined, take: 100 }),
    staleTime: 60_000,
  });
  const allProjects: Project[] = projectsQ.data ?? [];

  // ПОЛНЫЕ группы только из справочника услуг (категории — ИМЕНА)
  const categoryGroups: ServiceGroup[] = useMemo(() => {
    return (allServices ?? [])
      .map((s: any) => {
        const sName = String(s?.nameRu ?? s?.name ?? s?.title ?? "Без названия");
        const sId = s?.id ? String(s.id) : undefined;

        const fromService = Array.isArray(s?.categories)
          ? s.categories
              .map((c: any) => String(c?.nameRu ?? c?.name ?? ""))
              .filter(Boolean)
          : [];

        // добор по каталогу категорий, где serviceId совпадает
        const fromCatalog = (allCats as any[])
          .filter((c) => String(c?.serviceId ?? c?.service?.id ?? "") === (sId ?? ""))
          .map((c) => String(c?.nameRu ?? c?.name ?? c?.title ?? ""))
          .filter(Boolean);

        const set = new Set<string>([...fromService, ...fromCatalog]);
        const cats = Array.from(set).sort((a, b) => a.localeCompare(b, "ru"));

        return { serviceId: sId, service: sName, categories: cats };
      })
      .filter((g) => g.categories.length > 0)
      .sort((a, b) => a.service.localeCompare(b.service, "ru"));
  }, [allServices, allCats]);

  // Уникальные типы помещений из проектов
  const allRoomTypes = useMemo(() => {
    const bag = new Set<string>();
    for (const p of allProjects) {
      if ((p as any).propertyType) bag.add((p as any).propertyType);
    }
    return Array.from(bag).sort();
  }, [allProjects]);

  // Фильтрация проектов по выбранным категориям (по ИМЕНАМ, как раньше)
  const filteredByCats = useMemo(() => {
    if (!selectedCats.length) return allProjects;

    return allProjects.filter((p: any) => {
      const projectCats: string[] = [];

      if (Array.isArray(p.categories)) {
        p.categories.forEach((cat: any) => {
          const name = cat?.nameRu || cat?.name || cat?.title;
          if (name) projectCats.push(String(name));
        });
      }
      if (Array.isArray(p.services)) {
        p.services.forEach((s: any) => {
          if (Array.isArray(s.categories)) {
            s.categories.forEach((cat: any) => {
              const name = cat?.nameRu || cat?.name;
              if (name) projectCats.push(String(name));
            });
          }
          if (Array.isArray(s.selectedCategories)) {
            s.selectedCategories.forEach((sc: any) => {
              const name = sc?.category?.nameRu || sc?.category?.name;
              if (name) projectCats.push(String(name));
            });
          }
        });
      }

      const sel = new Set(selectedCats.map(String));
      return projectCats.some((n) => sel.has(String(n)));
    });
  }, [allProjects, selectedCats]);

  // Фильтрация по типам помещений
  const filteredProjects = useMemo(() => {
    if (!selectedRoomTypes.length) return filteredByCats;
    return filteredByCats.filter((p: any) => p.propertyType && selectedRoomTypes.includes(p.propertyType));
  }, [filteredByCats, selectedRoomTypes]);

  // «Выбрать/снять все» по услуге (работаем именами)
  const toggleServiceGroup = (serviceName: string) => {
    const group = categoryGroups.find((g) => g.service === serviceName);
    if (!group) return;
    setSelectedCats((prev) => {
      const prevSet = new Set(prev.map(String));
      const allSelected = group.categories.every((c) => prevSet.has(String(c)));
      group.categories.forEach((c) => (allSelected ? prevSet.delete(String(c)) : prevSet.add(String(c))));
      return Array.from(prevSet);
    });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Проекты</h1>

        <div className="flex items-center gap-2">
          {/* Фильтр по категориям (все услуги → их категории) */}
          {categoryGroups.length > 0 && (
            <details className="group relative">
              <summary className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-yellow-400 px-3 text-sm font-medium hover:bg-yellow-500 transition-colors">
                Услуги
                {selectedCats.length > 0 && <span className="rounded-md bg-black/10 px-1.5 text-[11px] font-semibold">{selectedCats.length}</span>}
              </summary>
              <div className="absolute right-0 z-10 mt-2 w-[420px] max-h-[600px] overflow-y-auto rounded-2xl border bg-white p-4 shadow-lg">
                {categoryGroups.map((group, idx) => {
                  const selectedCount = group.categories.filter((name) => selectedCats.includes(name)).length;
                  const allSelected = selectedCount === group.categories.length && group.categories.length > 0;
                  const someSelected = selectedCount > 0 && !allSelected;

                  return (
                    <div key={`${group.service}-${group.serviceId ?? "na"}`} className={idx > 0 ? "mt-4 pt-4 border-t" : ""}>
                      <div className="mb-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleServiceGroup(group.service)}
                          className={`inline-flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-semibold uppercase tracking-wide transition ${
                            allSelected ? "bg-black text-white" : someSelected ? "bg-yellow-100 text-black" : "bg-neutral-100 text-neutral-900"
                          }`}
                          title={allSelected ? "Снять все категории услуги" : "Выбрать все категории услуги"}
                        >
                          {group.service}
                          <span className="rounded-md bg-white/30 px-1.5 py-0.5 text-[10px] font-bold">
                            {selectedCount}/{group.categories.length}
                          </span>
                        </button>
                        <div className="h-px flex-1 bg-neutral-200" />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {group.categories.map((name) => {
                          const active = selectedCats.includes(name);
                          return (
                            <button
                              key={name}
                              type="button"
                              onClick={() =>
                                setSelectedCats((prev) => (prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]))
                              }
                              className={`rounded-lg border px-3 py-2 text-sm text-left transition-all ${
                                active ? "bg-black text-white border-black shadow-sm" : "bg-white hover:bg-neutral-50 border-neutral-200"
                              }`}
                            >
                              {name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {selectedCats.length > 0 && (
                  <div className="mt-4 pt-4 flex items-center justify-between border-t">
                    <div className="text-xs text-neutral-600">
                      Выбрано категорий: <span className="font-semibold">{selectedCats.length}</span>
                    </div>
                    <button className="text-xs font-medium text-neutral-600 underline hover:text-black transition-colors" onClick={() => setSelectedCats([])} type="button">
                      Сбросить всё
                    </button>
                  </div>
                )}
              </div>
            </details>
          )}

          {/* Тип помещения */}
          {allRoomTypes.length > 0 && (
            <details className="group relative">
              <summary className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-yellow-400 px-3 text-sm font-medium hover:bg-yellow-500 transition-colors">
                Тип помещения
                {selectedRoomTypes.length > 0 && <span className="rounded-md bg-black/10 px-1.5 text-[11px] font-semibold">{selectedRoomTypes.length}</span>}
              </summary>
              <div className="absolute right-0 z-10 mt-2 w-[280px] rounded-2xl border bg-white p-4 shadow-lg">
                <div className="flex flex-col gap-2">
                  {allRoomTypes.map((type) => {
                    const active = selectedRoomTypes.includes(type);
                    const label = PROPERTY_TYPE_LABELS[type] || type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() =>
                          setSelectedRoomTypes((prev) => (prev.includes(type) ? prev.filter((x) => x !== type) : [...prev, type]))
                        }
                        className={`rounded-lg border px-3 py-2 text-sm text-left transition-all ${
                          active ? "bg-black text-white border-black shadow-sm" : "bg-white hover:bg-neutral-50 border-neutral-200"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {selectedRoomTypes.length > 0 && (
                  <div className="mt-4 pt-4 flex items-center justify-between border-t">
                    <div className="text-xs text-neutral-600">Выбрано: <span className="font-semibold">{selectedRoomTypes.length}</span></div>
                    <button className="text-xs font-medium text-neutral-600 underline hover:text-black transition-colors" onClick={() => setSelectedRoomTypes([])} type="button">
                      Сбросить
                    </button>
                  </div>
                )}
              </div>
            </details>
          )}

          <Button variant="secondary" onClick={() => projectsQ.refetch()}>
            Обновить
          </Button>
        </div>
      </header>

      {projectsQ.isLoading && <div className="text-center py-12 text-neutral-500">Загрузка проектов...</div>}

      {!projectsQ.isLoading && filteredProjects.length === 0 && (
        <div className="text-center py-12 text-neutral-600">
          {selectedCats.length > 0 || selectedRoomTypes.length > 0 ? "Нет проектов по выбранным фильтрам" : "Проектов пока нет"}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4">
        {filteredProjects.map((p) => (
          <ProjectCardWithPhotos key={p.id} project={p} />
        ))}
      </div>
    </div>
  );
}
