"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { type Project, listProjectAttachments } from "@/lib/projects";
import { fetchCategories, type Category } from "@/lib/categories";
import { ProjectCard } from "@/components/ProjectCard";

// Функция для загрузки всех проектов (публичный каталог)
async function searchProjects(params?: {
  cityId?: string;
  take?: number;
}): Promise<Project[]> {
  const { data } = await api.get("/projects", {
    params: params ?? {},
  });
  if (Array.isArray(data)) return data as Project[];
  if (data?.items) return data.items as Project[];
  return [];
}

const intersectsAny = (a?: string[] | null, b?: string[] | null) => {
  if (!a?.length || !b?.length) return false;
  const set = new Set(a.map(String));
  for (const x of b) if (set.has(String(x))) return true;
  return false;
};

// Маппинг типов помещений на русский
const PROPERTY_TYPE_LABELS: Record<string, string> = {
  APARTMENT: "Квартира",
  HOUSE: "Дом",
  OFFICE: "Офис",
  RETAIL: "Коммерческое помещение",
  WAREHOUSE: "Склад",
  OTHER: "Другое",
};

/** Компонент карточки проекта с загрузкой фото */
function ProjectCardWithPhotos({ project }: { project: Project }) {
  // Загружаем вложения для каждого проекта
  const { data: attachments = [] } = useQuery({
    queryKey: ["project", project.id, "attachments"],
    queryFn: () => listProjectAttachments(project.id),
    staleTime: 60_000,
  });

  // Берем фото из вложений или из поля photos
  const photoUrls: string[] = attachments.length
    ? attachments
        .slice(0, 3)
        .map((a: any) => a?.url)
        .filter(Boolean)
    : ((project as any)?.photos as string[] | undefined) ?? [];

  // Извлекаем категории для отображения в формате объектов
  const displayCategories: Array<{ id?: string; name?: string; nameRu?: string }> = [];
  
  if (Array.isArray(project.categories)) {
    project.categories.forEach((cat) => {
      if (typeof cat === 'string') {
        displayCategories.push({ name: cat, nameRu: cat });
      } else if (cat) {
        displayCategories.push(cat);
      }
    });
  }
  
  if (Array.isArray(project.services)) {
    project.services.forEach((s) => {
      if (Array.isArray(s.categories)) {
        s.categories.forEach((cat) => {
          if (cat) displayCategories.push(cat);
        });
      }
      if (Array.isArray(s.selectedCategories)) {
        s.selectedCategories.forEach((sc) => {
          if (sc?.category) displayCategories.push(sc.category);
        });
      }
    });
  }

  return (
    <ProjectCard
      id={project.id}
      title={project.title || `Проект #${project.id}`}
      description={project.description}
      cityId={project.cityId}
      budget={project.budgetEstimated}
      categories={displayCategories}
      photos={photoUrls}
      propertyType={project.propertyType}
    />
  );
}

export default function ProjectsPage() {
  const [cityId, setCityId] = useState<string>("");
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [selectedRoomTypes, setSelectedRoomTypes] = useState<string[]>([]);

  // Загрузка категорий
  const { data: allCats = [] } = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: fetchCategories,
    staleTime: 5 * 60_000,
  });

  // Загрузка проектов
  const projectsQ = useQuery({
    queryKey: ["projects", "public", cityId || null],
    queryFn: () => searchProjects({ 
      cityId: cityId || undefined,
      take: 100 
    }),
    staleTime: 60_000,
  });

  const allProjects: Project[] = projectsQ.data ?? [];

  // Собираем категории с группировкой по услугам
  const categoryGroups = useMemo(() => {
    const groups = new Map<string, Set<string>>();
    
    for (const p of allProjects) {
      // Старый формат: categories без группировки
      if (Array.isArray(p.categories) && p.categories.length > 0) {
        if (!groups.has('Общие')) groups.set('Общие', new Set());
        p.categories.forEach((cat) => {
          const name = cat?.nameRu || cat?.name || cat?.title;
          if (name) groups.get('Общие')!.add(String(name));
        });
      }
      
      // Новый формат: services -> categories с названием услуги
      if (Array.isArray(p.services)) {
        p.services.forEach((s) => {
          const serviceName = s.service?.nameRu || s.service?.name || s.service?.title || 'Без названия';
          
          if (!groups.has(serviceName)) groups.set(serviceName, new Set());
          
          if (Array.isArray(s.categories)) {
            s.categories.forEach((cat) => {
              const name = cat?.nameRu || cat?.name;
              if (name) groups.get(serviceName)!.add(String(name));
            });
          }
          
          if (Array.isArray(s.selectedCategories)) {
            s.selectedCategories.forEach((sc) => {
              const name = sc?.category?.nameRu || sc?.category?.name;
              if (name) groups.get(serviceName)!.add(String(name));
            });
          }
        });
      }
    }
    
    // Преобразуем в массив и сортируем
    return Array.from(groups.entries())
      .map(([service, cats]) => ({
        service,
        categories: Array.from(cats).sort((a, b) => a.localeCompare(b, "ru"))
      }))
      .filter(g => g.categories.length > 0)
      .sort((a, b) => a.service.localeCompare(b.service, "ru"));
  }, [allProjects]);

  // Все уникальные категории (для фильтрации)
  const allCategoryNames = useMemo(() => {
    const all = new Set<string>();
    categoryGroups.forEach(g => g.categories.forEach(c => all.add(c)));
    return Array.from(all);
  }, [categoryGroups]);

  // Собираем уникальные типы помещений из проектов
  const allRoomTypes = useMemo(() => {
    const bag = new Set<string>();
    for (const p of allProjects) {
      if (p.propertyType) {
        bag.add(p.propertyType);
      }
    }
    return Array.from(bag).sort();
  }, [allProjects]);

  // Фильтрация по категориям
  const filteredByCats = useMemo(() => {
    if (!selectedCats.length) return allProjects;
    
    return allProjects.filter((p) => {
      const projectCats: string[] = [];
      
      // Старый формат
      if (Array.isArray(p.categories)) {
        p.categories.forEach((cat) => {
          const name = cat?.nameRu || cat?.name || cat?.title;
          if (name) projectCats.push(String(name));
        });
      }
      
      // Новый формат
      if (Array.isArray(p.services)) {
        p.services.forEach((s) => {
          if (Array.isArray(s.categories)) {
            s.categories.forEach((cat) => {
              const name = cat?.nameRu || cat?.name;
              if (name) projectCats.push(String(name));
            });
          }
          if (Array.isArray(s.selectedCategories)) {
            s.selectedCategories.forEach((sc) => {
              const name = sc?.category?.nameRu || sc?.category?.name;
              if (name) projectCats.push(String(name));
            });
          }
        });
      }
      
      return intersectsAny(projectCats, selectedCats);
    });
  }, [allProjects, selectedCats]);

  // Фильтрация по типам помещений
  const filteredProjects = useMemo(() => {
    if (!selectedRoomTypes.length) return filteredByCats;
    return filteredByCats.filter((p) => {
      return p.propertyType && selectedRoomTypes.includes(p.propertyType);
    });
  }, [filteredByCats, selectedRoomTypes]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Проекты</h1>

        <div className="flex items-center gap-2">
          {/* Фильтр по городу */}
          {/* <Input
            placeholder="ID города..."
            value={cityId}
            onChange={(e) => setCityId(e.target.value)}
            className="h-10 w-56"
          /> */}

          {/* Фильтр по категориям услуг */}
          {categoryGroups.length > 0 && (
            <details className="group relative">
              <summary className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-yellow-400 px-3 text-sm font-medium hover:bg-yellow-500 transition-colors">
                Услуги
                {selectedCats.length > 0 && (
                  <span className="rounded-md bg-black/10 px-1.5 text-[11px] font-semibold">
                    {selectedCats.length}
                  </span>
                )}
              </summary>
              <div className="absolute right-0 z-10 mt-2 w-[420px] max-h-[600px] overflow-y-auto rounded-2xl border bg-white p-4 shadow-lg">
                {categoryGroups.map((group, idx) => (
                  <div key={group.service} className={idx > 0 ? "mt-4 pt-4 border-t" : ""}>
                    {/* Заголовок услуги */}
                    <div className="mb-2 flex items-center gap-2">
                      <span className="text-xs font-semibold text-neutral-900 uppercase tracking-wide">
                        {group.service}
                      </span>
                      <div className="h-px flex-1 bg-neutral-200" />
                    </div>
                    
                    {/* Категории внутри услуги */}
                    <div className="grid grid-cols-2 gap-2">
                      {group.categories.map((name) => {
                        const active = selectedCats.includes(name);
                        return (
                          <button
                            key={name}
                            type="button"
                            onClick={() =>
                              setSelectedCats((prev) =>
                                prev.includes(name)
                                  ? prev.filter((x) => x !== name)
                                  : [...prev, name]
                              )
                            }
                            className={`rounded-lg border px-3 py-2 text-sm text-left transition-all ${
                              active
                                ? "bg-black text-white border-black shadow-sm"
                                : "bg-white hover:bg-neutral-50 border-neutral-200"
                            }`}
                          >
                            {name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {selectedCats.length > 0 && (
                  <div className="mt-4 pt-4 flex items-center justify-between border-t">
                    <div className="text-xs text-neutral-600">
                      Выбрано категорий: <span className="font-semibold">{selectedCats.length}</span>
                    </div>
                    <button
                      className="text-xs font-medium text-neutral-600 underline hover:text-black transition-colors"
                      onClick={() => setSelectedCats([])}
                      type="button"
                    >
                      Сбросить всё
                    </button>
                  </div>
                )}
              </div>
            </details>
          )}

          {/* Фильтр по типу помещения */}
          {allRoomTypes.length > 0 && (
            <details className="group relative">
              <summary className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-yellow-400 px-3 text-sm font-medium hover:bg-yellow-500 transition-colors">
                Тип помещения
                {selectedRoomTypes.length > 0 && (
                  <span className="rounded-md bg-black/10 px-1.5 text-[11px] font-semibold">
                    {selectedRoomTypes.length}
                  </span>
                )}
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
                          setSelectedRoomTypes((prev) =>
                            prev.includes(type)
                              ? prev.filter((x) => x !== type)
                              : [...prev, type]
                          )
                        }
                        className={`rounded-lg border px-3 py-2 text-sm text-left transition-all ${
                          active
                            ? "bg-black text-white border-black shadow-sm"
                            : "bg-white hover:bg-neutral-50 border-neutral-200"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {selectedRoomTypes.length > 0 && (
                  <div className="mt-4 pt-4 flex items-center justify-between border-t">
                    <div className="text-xs text-neutral-600">
                      Выбрано: <span className="font-semibold">{selectedRoomTypes.length}</span>
                    </div>
                    <button
                      className="text-xs font-medium text-neutral-600 underline hover:text-black transition-colors"
                      onClick={() => setSelectedRoomTypes([])}
                      type="button"
                    >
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

      {projectsQ.isLoading && (
        <div className="text-center py-12 text-neutral-500">Загрузка проектов...</div>
      )}

      {!projectsQ.isLoading && filteredProjects.length === 0 && (
        <div className="text-center py-12 text-neutral-600">
          {selectedCats.length > 0 || selectedRoomTypes.length > 0
            ? "Нет проектов по выбранным фильтрам"
            : "Проектов пока нет"}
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