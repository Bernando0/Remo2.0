"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { searchContractors, type ContractorListItem } from "@/lib/contractors";
import ContractorCard from "@/components/contractor/ContractorCard";
import { fetchCategories, type Category } from "@/lib/categories";
import { fetchCities, type City } from "@/lib/cities";

const intersectsAny = (a?: string[] | null, b?: string[] | null) => {
  if (!a?.length || !b?.length) return false;
  const set = new Set(a.map(String));
  for (const x of b) if (set.has(String(x))) return true;
  return false;
};

export default function ContractorsCatalogPage() {
  const [citySlug, setCitySlug] = useState<string>("");
  const [selectedCats, setSelectedCats] = useState<string[]>([]);

  // Загрузка справочников
  const { data: allCats = [] } = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: fetchCategories,
    staleTime: 5 * 60_000,
  });

  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["cities"],
    queryFn: fetchCities,
    staleTime: 5 * 60_000,
  });

  // Загрузка исполнителей
  const { data: contractors = [], isLoading } = useQuery<ContractorListItem[]>({
    queryKey: ["contractors", { citySlug: citySlug || undefined }],
    queryFn: () => searchContractors({ citySlug: citySlug || undefined }),
    staleTime: 60_000,
  });

  // Карта id категории -> название
  const catMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of allCats) {
      const id = String((c as any).id ?? "");
      const name = (c.nameRu ?? c.title ?? c.name ?? "").toString();
      if (id && name) map.set(id, name);
    }
    return map;
  }, [allCats]);

  // Дополняем исполнителей именами категорий и извлекаем categoryIds из services
  const withNames = useMemo(() => {
    return (contractors ?? []).map((c) => {
      // Собираем все categoryIds из разных источников
      const allCatIds = new Set<string>();
      
      // Из старого формата categoryIds
      (c.categoryIds ?? []).forEach((id) => allCatIds.add(String(id)));
      
      // Из нового формата services.selectedCategories
      if (Array.isArray(c.services)) {
        c.services.forEach((s: any) => {
          if (Array.isArray(s.selectedCategories)) {
            s.selectedCategories.forEach((sc: any) => {
              if (sc.categoryId) allCatIds.add(String(sc.categoryId));
            });
          }
        });
      }
      
      const ids = Array.from(allCatIds);
      const cats = ids
        .map((id) => ({ id, name: catMap.get(id) || "" }))
        .filter((x) => x.name) as { id: string; name: string }[];
      
      return { ...c, categoryIds: ids, categories: cats };
    });
  }, [contractors, catMap]);

  // Собираем уникальные категории из справочника allCats
  const allCategoryOptions = useMemo(() => {
    return allCats
      .map((c) => ({
        id: String((c as any).id ?? ""),
        name: (c.nameRu ?? c.title ?? c.name ?? "").toString(),
      }))
      .filter((x) => x.id && x.name)
      .sort((a, b) => a.name.localeCompare(b.name, "ru"));
  }, [allCats]);

  // Фильтрация по категориям
  const filtered = useMemo(() => {
    if (!selectedCats.length) return withNames;
    const set = new Set(selectedCats.map(String));
    return withNames.filter((c) => {
      const ids = (c.categoryIds ?? c.categories?.map((x) => x.id) ?? []).map(String);
      if (!ids.length) return false;
      return ids.some((id) => set.has(id));
    });
  }, [withNames, selectedCats]);

  // Опции городов
  const cityOptions = useMemo(
    () =>
      cities
        .map((c) => ({
          slug: c.slug || "",
          label: c.nameRu || c.nameEn || c.slug || "",
        }))
        .filter((x) => x.slug && x.label)
        .sort((a, b) => a.label.localeCompare(b.label, "ru")),
    [cities]
  );

  return (
    <main className="p-4 md:p-6 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Специалисты</h1>

        <div className="flex items-center gap-2">
          {/* Фильтр по городу */}
          {cityOptions.length > 0 && (
            <details className="group relative">
              <summary className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-yellow-400 px-3 text-sm font-medium hover:bg-yellow-500 transition-colors">
                Город
                {citySlug && (
                  <span className="rounded-md bg-black/10 px-1.5 text-[11px] font-semibold">
                    1
                  </span>
                )}
              </summary>
              <div className="absolute right-0 z-10 mt-2 w-[280px] max-h-[400px] overflow-y-auto rounded-2xl border bg-white p-4 shadow-lg">
                <div className="flex flex-col gap-2">
                  {cityOptions.map((city) => {
                    const active = citySlug === city.slug;
                    return (
                      <button
                        key={city.slug}
                        type="button"
                        onClick={() => setCitySlug(active ? "" : city.slug)}
                        className={`rounded-lg border px-3 py-2 text-sm text-left transition-all ${
                          active
                            ? "bg-black text-white border-black shadow-sm"
                            : "bg-white hover:bg-neutral-50 border-neutral-200"
                        }`}
                      >
                        {city.label}
                      </button>
                    );
                  })}
                </div>

                {citySlug && (
                  <div className="mt-4 pt-4 border-t">
                    <button
                      className="text-xs font-medium text-neutral-600 underline hover:text-black transition-colors"
                      onClick={() => setCitySlug("")}
                      type="button"
                    >
                      Сбросить
                    </button>
                  </div>
                )}
              </div>
            </details>
          )}

          {/* Фильтр по категориям */}
          {allCategoryOptions.length > 0 && (
            <details className="group relative">
              <summary className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-yellow-400 px-3 text-sm font-medium hover:bg-yellow-500 transition-colors">
                Категории
                {selectedCats.length > 0 && (
                  <span className="rounded-md bg-black/10 px-1.5 text-[11px] font-semibold">
                    {selectedCats.length}
                  </span>
                )}
              </summary>
              <div className="absolute right-0 z-10 mt-2 w-[380px] max-h-[600px] overflow-y-auto rounded-2xl border bg-white p-4 shadow-lg">
                <div className="grid grid-cols-2 gap-2">
                  {allCategoryOptions.map((cat) => {
                    const active = selectedCats.includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          setSelectedCats((prev) =>
                            prev.includes(cat.id)
                              ? prev.filter((x) => x !== cat.id)
                              : [...prev, cat.id]
                          )
                        }
                        className={`rounded-lg border px-3 py-2 text-sm text-left transition-all ${
                          active
                            ? "bg-black text-white border-black shadow-sm"
                            : "bg-white hover:bg-neutral-50 border-neutral-200"
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>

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

          <Button
            variant="secondary"
            onClick={() => {
              setCitySlug("");
              setSelectedCats([]);
            }}
          >
            Сбросить фильтры
          </Button>
        </div>
      </header>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="h-40 rounded-2xl border bg-white animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-neutral-600">
          {selectedCats.length > 0 || citySlug
            ? "Специалисты не найдены по выбранным фильтрам"
            : "Специалисты не найдены"}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filtered.map((c) => (
            <ContractorCard key={c.id} c={c} />
          ))}
        </div>
      )}
    </main>
  );
}