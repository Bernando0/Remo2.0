// src/lib/filters.ts
export type Id = string;

export function intersectsAny(a?: Id[] | null, b?: Id[] | null): boolean {
  if (!a?.length || !b?.length) return false;
  const set = new Set(a);
  for (const x of b) if (set.has(x)) return true;
  return false;
}

export function eqOrEmpty(filter?: string | null, value?: string | null) {
  if (!filter) return true;
  return (value ?? "") === filter;
}

export function inRange(n?: number | null, min?: number, max?: number) {
  if (min != null && (n ?? -Infinity) < min) return false;
  if (max != null && (n ?? Infinity) > max) return false;
  return true;
}

/** Универсальный резолвер города (поддерживает slug/название/объект) */
export function resolveCitySlug(raw?: any): string | undefined {
  if (!raw) return undefined;
  if (typeof raw === "string") return raw;
  return raw.slug || raw.nameRu || raw.name || raw.citySlug || raw.city || undefined;
}

/** Извлекает categoryIds из разных структур Проекта (как в твоих примерах) */
export function projectCategoryIds(p: any): string[] {
  // Вариант 1: normalized
  if (Array.isArray(p.categoryIds)) return p.categoryIds as string[];
  // Вариант 2: services[].selectedCategories[].categoryId
  if (Array.isArray(p.services)) {
    const out: string[] = [];
    for (const s of p.services) {
      if (Array.isArray(s.selectedCategories)) {
        for (const sc of s.selectedCategories) {
          const id = sc?.categoryId || sc?.id;
          if (id) out.push(id);
        }
      }
    }
    return Array.from(new Set(out));
  }
  // Вариант 3: categories: [{id}] или [{categoryId}]
  if (Array.isArray(p.categories)) {
    return Array.from(
      new Set(
        p.categories
          .map((c: any) => c?.id || c?.categoryId)
          .filter(Boolean)
      )
    );
  }
  return [];
}

/** Извлекает categoryIds из разных структур Исполнителя */
export function contractorCategoryIds(c: any): string[] {
  // normalized
  if (Array.isArray(c.categoryIds)) return c.categoryIds as string[];
  // categories: [{id}] или [{categoryId}]
  if (Array.isArray(c.categories)) {
    return Array.from(
      new Set(
        c.categories
          .map((x: any) => x?.id || x?.categoryId)
          .filter(Boolean)
      )
    );
  }
  return [];
}
