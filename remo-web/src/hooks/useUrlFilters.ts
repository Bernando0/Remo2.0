// src/hooks/useUrlFilters.ts
"use client";
import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export type FiltersState = {
  city?: string;        // slug города
  cats: string[];       // категории
  room?: string;        // тип помещения (только для проектов)
  min?: number;         // бюджет
  max?: number;
};

const parseArr = (s: string | null) => (s ? s.split(",").filter(Boolean) : []);
const toStr = (n?: number) => (n == null ? undefined : String(n));

export function useUrlFilters(opts?: { withRoom?: boolean }) {
  const sp = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const [draft, setDraft] = useState<FiltersState>({
    city: sp.get("city") || undefined,
    cats: parseArr(sp.get("cats")),
    room: opts?.withRoom ? sp.get("room") || undefined : undefined,
    min: sp.get("min") ? Number(sp.get("min")) : undefined,
    max: sp.get("max") ? Number(sp.get("max")) : undefined,
  });

  useEffect(() => {
    setDraft({
      city: sp.get("city") || undefined,
      cats: parseArr(sp.get("cats")),
      room: opts?.withRoom ? sp.get("room") || undefined : undefined,
      min: sp.get("min") ? Number(sp.get("min")) : undefined,
      max: sp.get("max") ? Number(sp.get("max")) : undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp.toString()]);

  const apply = useCallback(() => {
    const usp = new URLSearchParams();
    if (draft.city) usp.set("city", draft.city);
    if (draft.cats.length) usp.set("cats", draft.cats.join(","));
    if (opts?.withRoom && draft.room) usp.set("room", draft.room);
    if (draft.min != null) usp.set("min", toStr(draft.min)!);
    if (draft.max != null) usp.set("max", toStr(draft.max)!);
    router.replace(`${pathname}?${usp.toString()}`);
  }, [draft, pathname, router, opts?.withRoom]);

  const reset = useCallback(() => {
    router.replace(pathname);
  }, [pathname, router]);

  return { draft, setDraft, apply, reset };
}
