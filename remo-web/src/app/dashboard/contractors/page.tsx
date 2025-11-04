"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { searchContractors, type ContractorListItem } from "@/lib/contractors";
import ContractorCard from "@/components/contractor/ContractorCard";
import { fetchCategories, type Category } from "@/lib/categories";
import { fetchCities, type City } from "@/lib/cities";
import { fetchServices, type Service } from "@/lib/services";

type GroupByService = {
  serviceId?: string;
  service: string;
  categories: Array<{ id: string; name: string }>;
};

export default function ContractorsCatalogPage() {
  const [citySlug, setCitySlug] = useState<string>("");
  const [selectedCats, setSelectedCats] = useState<string[]>([]); // по ID категорий

  // Справочники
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
  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["cities"],
    queryFn: fetchCities,
    staleTime: 5 * 60_000,
  });

  // Исполнители
  const {
    data: contractors = [],
    isLoading,
    refetch,
  } = useQuery<ContractorListItem[]>({
    queryKey: ["contractors", { citySlug: citySlug || undefined }],
    queryFn: () => searchContractors({ citySlug: citySlug || undefined }),
    staleTime: 60_000,
  });

  // id категории -> имя (fallback)
  const catMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of allCats) {
      const id = String((c as any).id ?? "");
      const name = (c as any)?.nameRu ?? (c as any)?.title ?? (c as any)?.name ?? "";
      if (id && name) map.set(id, String(name));
    }
    return map;
  }, [allCats]);

  // ПОЛНЫЕ группы только из справочника услуг (без «Категории»)
  const categoryGroups: GroupByService[] = useMemo(() => {
    return (allServices ?? [])
      .map((s: any) => {
        const sName = String(s?.nameRu ?? s?.name ?? s?.title ?? "Без названия");
        const sId = s?.id ? String(s.id) : undefined;

        const fromService = Array.isArray(s?.categories)
          ? s.categories
              .map((c: any) => ({
                id: String(c?.id ?? ""),
                name: String(c?.nameRu ?? c?.name ?? ""),
              }))
              .filter((x) => x.id && x.name)
          : [];

        // Дополнительно доберём из общего каталога те категории, у которых serviceId совпадает
        const fromCatalog = (allCats as any[])
          .filter((c) => String(c?.serviceId ?? c?.service?.id ?? "") === (sId ?? ""))
          .map((c) => ({
            id: String(c?.id ?? ""),
            name: String(c?.nameRu ?? c?.name ?? c?.title ?? ""),
          }))
          .filter((x) => x.id && x.name);

        const uniq = new Map<string, string>();
        for (const it of [...fromService, ...fromCatalog]) {
          if (!uniq.has(it.id)) uniq.set(it.id, it.name || catMap.get(it.id) || "");
        }

        const cats = Array.from(uniq.entries())
          .map(([id, name]) => ({ id, name }))
          .filter((x) => x.id && x.name)
          .sort((a, b) => a.name.localeCompare(b.name, "ru"));

        return { serviceId: sId, service: sName, categories: cats };
      })
      .filter((g) => g.categories.length > 0)
      .sort((a, b) => a.service.localeCompare(b.service, "ru"));
  }, [allServices, allCats, catMap]);

  // Для карточек исполнителей: нормализуем имена категорий
  const contractorsWithCatNames = useMemo(() => {
    return (contractors ?? []).map((c: any) => {
      const allCatIds = new Set<string>();

      (c?.categoryIds ?? []).forEach((id: string) => allCatIds.add(String(id)));

      if (Array.isArray(c?.services)) {
        c.services.forEach((s: any) => {
          if (Array.isArray(s?.selectedCategories)) {
            s.selectedCategories.forEach((sc: any) => sc?.categoryId && allCatIds.add(String(sc.categoryId)));
          }
          if (Array.isArray(s?.categories)) {
            s.categories.forEach((cat: any) => cat?.id && allCatIds.add(String(cat.id)));
          }
        });
      }

      const ids = Array.from(allCatIds);
      const cats = ids.map((id) => ({ id, name: catMap.get(id) || "" })).filter((x) => x.name);

      return { ...c, categoryIds: ids, categories: cats };
    });
  }, [contractors, catMap]);

  // Фильтрация исполнителей по выбранным категориям (ID)
  const filtered = useMemo(() => {
    if (!selectedCats.length) return contractorsWithCatNames;
    const set = new Set(selectedCats.map(String));
    return contractorsWithCatNames.filter((c: any) => {
      const ids = (c.categoryIds ?? c.categories?.map((x: any) => x.id) ?? []).map(String);
      return ids.some((id: string) => set.has(id));
    });
  }, [contractorsWithCatNames, selectedCats]);

  // Города
  const cityOptions = useMemo(
    () =>
      (cities ?? [])
        .map((c) => ({
          slug: (c as any).slug || "",
          label: (c as any).nameRu || (c as any).nameEn || (c as any).slug || "",
        }))
        .filter((x) => x.slug && x.label)
        .sort((a, b) => a.label.localeCompare(b.label, "ru")),
    [cities]
  );

  // «Выбрать/снять все» по услуге
  const toggleServiceGroup = (serviceName: string) => {
    const group = categoryGroups.find((g) => g.service === serviceName);
    if (!group) return;
    setSelectedCats((prev) => {
      const prevSet = new Set(prev.map(String));
      const groupIds = group.categories.map((c) => String(c.id));
      const allSelected = groupIds.every((id) => prevSet.has(id));
      groupIds.forEach((id) => (allSelected ? prevSet.delete(id) : prevSet.add(id)));
      return Array.from(prevSet);
    });
  };

  return (
    <main className="p-4 md:p-6 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Специалисты</h1>

        <div className="flex items-center gap-2">
          {/* Город */}
          {cityOptions.length > 0 && (
            <details className="group relative">
              <summary className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-yellow-400 px-3 text-sm font-medium hover:bg-yellow-500 transition-colors">
                Город
                {citySlug && <span className="rounded-md bg-black/10 px-1.5 text-[11px] font-semibold">1</span>}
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
                          active ? "bg-black text-white border-black shadow-sm" : "bg-white hover:bg-neutral-50 border-neutral-200"
                        }`}
                      >
                        {city.label}
                      </button>
                    );
                  })}
                </div>

                {citySlug && (
                  <div className="mt-4 pt-4 border-t">
                    <button className="text-xs font-medium text-neutral-600 underline hover:text-black transition-colors" onClick={() => setCitySlug("")} type="button">
                      Сбросить
                    </button>
                  </div>
                )}
              </div>
            </details>
          )}

          {/* Категории (все услуги → их категории) */}
          {categoryGroups.length > 0 && (
            <details className="group relative">
              <summary className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-yellow-400 px-3 text-sm font-medium hover:bg-yellow-500 transition-colors">
                Категории
                {selectedCats.length > 0 && <span className="rounded-md bg-black/10 px-1.5 text-[11px] font-semibold">{selectedCats.length}</span>}
              </summary>
              <div className="absolute right-0 z-10 mt-2 w-[460px] max-h-[600px] overflow-y-auto rounded-2xl border bg-white p-4 shadow-lg">
                {categoryGroups.map((group, idx) => {
                  const selectedCount = group.categories.filter((c) => selectedCats.includes(c.id)).length;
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
                        {group.categories.map((cat) => {
                          const active = selectedCats.includes(cat.id);
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() =>
                                setSelectedCats((prev) => (prev.includes(cat.id) ? prev.filter((x) => x !== cat.id) : [...prev, cat.id]))
                              }
                              className={`rounded-lg border px-3 py-2 text-sm text-left transition-all ${
                                active ? "bg-black text-white border-black shadow-sm" : "bg-white hover:bg-neutral-50 border-neutral-200"
                              }`}
                            >
                              {cat.name}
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

          <Button
            variant="secondary"
            onClick={() => {
              setCitySlug("");
              setSelectedCats([]);
              refetch();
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
          {selectedCats.length > 0 || citySlug ? "Специалисты не найдены по выбранным фильтрам" : "Специалисты не найдены"}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filtered.map((c) => (
            <ContractorCard key={c.id} c={c as any} />
          ))}
        </div>
      )}
    </main>
  );
}
