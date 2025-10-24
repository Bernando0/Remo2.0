"use client";

import { useMemo } from "react";

export type CityOption = { slug: string; label: string };
export type CategoryOption = { id: string; name: string };

export default function FiltersBar(props: {
  cities: CityOption[];
  categories: CategoryOption[];
  citySlug?: string;
  onCityChange: (slug?: string) => void;
  selectedCategoryIds: string[];
  onCategoriesChange: (ids: string[]) => void;
  onReset: () => void;
  onApply: () => void;
}) {
  const {
    cities,
    categories,
    citySlug,
    onCityChange,
    selectedCategoryIds,
    onCategoriesChange,
    onReset,
    onApply,
  } = props;

  const selectedCount = selectedCategoryIds.length;

  const selectedNames = useMemo(
    () =>
      categories
        .filter((c) => selectedCategoryIds.includes(c.id))
        .map((c) => c.name),
    [categories, selectedCategoryIds]
  );

  const toggleCat = (id: string) => {
    const s = new Set(selectedCategoryIds);
    s.has(id) ? s.delete(id) : s.add(id);
    onCategoriesChange(Array.from(s));
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Город */}
      <div className="relative">
        <select
          className="h-10 rounded-xl bg-yellow-400 px-3 text-sm font-medium"
          value={citySlug ?? ""}
          onChange={(e) => onCityChange(e.target.value || undefined)}
        >
          <option value="">Все города</option>
          {cities.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {/* Услуги (категории) */}
      <details className="group relative">
        <summary className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-yellow-400 px-3 text-sm font-medium">
          Услуги
          {selectedCount > 0 && (
            <span className="rounded-md bg-black/10 px-1.5 text-[11px]">{selectedCount}</span>
          )}
        </summary>
        <div className="absolute z-10 mt-2 w-[320px] rounded-2xl border bg-white p-3 shadow-lg">
          <div className="grid grid-cols-2 gap-2">
            {categories.map((c) => {
              const active = selectedCategoryIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleCat(c.id)}
                  className={`rounded-lg border px-2 py-1 text-sm ${
                    active ? "bg-black text-white" : "bg-white"
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>

          {selectedNames.length > 0 && (
            <div className="mt-2 text-[12px] text-neutral-500">
              Выбрано: {selectedNames.join(", ")}
            </div>
          )}
        </div>
      </details>

      {/* Бюджет — заглушки для вида */}
      <input
        type="number"
        placeholder="От 〒"
        className="h-10 w-24 rounded-xl bg-neutral-100 px-3 text-sm"
      />
      <input
        type="number"
        placeholder="До 〒"
        className="h-10 w-24 rounded-xl bg-neutral-100 px-3 text-sm"
      />

      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={onReset}
          className="h-10 rounded-xl bg-neutral-100 px-4 text-sm"
        >
          Сбросить
        </button>
        <button
          type="button"
          onClick={onApply}
          className="h-10 rounded-xl bg-black px-4 text-sm text-white"
        >
          Применить
        </button>
      </div>
    </div>
  );
}
