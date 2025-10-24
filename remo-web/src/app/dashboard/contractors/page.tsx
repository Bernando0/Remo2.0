"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { searchContractors, type ContractorListItem } from "@/lib/contractors";
import ContractorCard from "@/components/contractor/ContractorCard";
import FiltersBar, { type CityOption } from "@/components/contractor/FiltersBar";
import { fetchCategories, type Category } from "@/lib/categories";
import { fetchCities, type City } from "@/lib/cities";

export default function ContractorsCatalogPage() {
  const [citySlug, setCitySlug] = useState<string | undefined>(undefined);
  const [selectedCats, setSelectedCats] = useState<string[]>([]);

  // справочники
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

  // список исполнителей
  const { data: contractors = [], isLoading } = useQuery<ContractorListItem[]>({
    queryKey: ["contractors", { citySlug }],
    queryFn: () => searchContractors({ citySlug }),
    staleTime: 60_000,
  });

  // карта id категории -> название
  const catMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of allCats) {
      const id = String((c as any).id ?? "");
      const name = (c.nameRu ?? c.title ?? c.name ?? "").toString();
      if (id && name) map.set(id, name);
    }
    return map;
  }, [allCats]);

  // дополняем исполнителей именами категорий, если пришли только id
  const withNames = useMemo(() => {
    return (contractors ?? []).map((c) => {
      const ids = (c.categoryIds ?? []).map(String);
      const cats = ids
        .map((id) => ({ id, name: catMap.get(id) || "" }))
        .filter((x) => x.name) as { id: string; name: string }[];
      return cats.length ? { ...c, categories: cats } : c;
    });
  }, [contractors, catMap]);

  // клиентская фильтрация по выбранным категориям (пересечение)
  const filtered = useMemo(() => {
    if (!selectedCats.length) return withNames;
    const set = new Set(selectedCats.map(String));
    return withNames.filter((c) => {
      const ids = (c.categoryIds ?? c.categories?.map((x) => x.id) ?? []).map(String);
      if (!ids.length) return false;
      return ids.some((id) => set.has(id));
    });
  }, [withNames, selectedCats]);

  const cityOptions: CityOption[] = useMemo(
    () =>
      cities
        .map((c) => ({
          slug: c.slug || "",
          label: c.nameRu || c.nameEn || c.slug || "",
        }))
        .filter((x) => x.slug && x.label),
    [cities]
  );

  const categoryOptions = useMemo(
    () =>
      allCats
        .map((c) => ({
          id: String((c as any).id ?? ""),
          name: (c.nameRu ?? c.title ?? c.name ?? "").toString(),
        }))
        .filter((x) => x.id && x.name),
    [allCats]
  );

  return (
    <main className="p-4 md:p-6">
      <div className="mb-4">
        <FiltersBar
          cities={cityOptions}
          categories={categoryOptions}
          citySlug={citySlug}
          onCityChange={setCitySlug}
          selectedCategoryIds={selectedCats}
          onCategoriesChange={setSelectedCats}
          onReset={() => {
            setCitySlug(undefined);
            setSelectedCats([]);
          }}
          onApply={() => {
            /* фильтрация уже “живая” */
          }}
        />
      </div>

      <h1 className="mb-4 text-2xl font-bold">Специалисты</h1>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="h-40 rounded-2xl border bg-white animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-neutral-600">Исполнители не найдены</div>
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
