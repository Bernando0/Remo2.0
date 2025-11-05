"use client";

import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listFavoriteProjects } from "@/lib/favorites";
import { api } from "@/lib/api";

/**
 * Единый источник правды: множество избранных projectId
 * + мутация toggle с оптимистичным обновлением.
 */
export function useFavoriteProjectIds() {
  const qc = useQueryClient();

  const favQ = useQuery({
    queryKey: ["favorites", "projects", { take: 9999 }],
    queryFn: () => listFavoriteProjects({ take: 9999 }),
    staleTime: 60_000,
  });

  const favoriteIds = useMemo(() => {
    const ids = new Set<string>();
    const items = (favQ.data?.items ?? []) as Array<{ id: string }>;
    for (const it of items) ids.add(String(it.id));
    return ids;
  }, [favQ.data]);

  const toggle = useMutation({
    // ⚠️ Если у тебя другие эндпоинты — просто замени на свои
    mutationFn: async (p: { projectId: string; next: boolean }) => {
      const { projectId, next } = p;
      if (next) {
        await api.post(`/favorites`); // добавить
      } else {
        await api.delete(`/favorites`); // убрать
      }
      return p;
    },

    // оптимистично переключаем id во всех местах
    onMutate: async ({ projectId, next }) => {
      await qc.cancelQueries();

      // 1) Оптимистично правим список избранных
      const favKey = ["favorites", "projects", { take: 9999 }];
      const prevFav = qc.getQueryData<any>(favKey);
      qc.setQueryData(favKey, (old: any) => {
        const items: any[] = Array.isArray(old?.items) ? [...old.items] : [];
        const idx = items.findIndex((x) => String(x.id) === String(projectId));
        if (next && idx === -1) {
          items.unshift({ id: projectId }); // мини-объект достаточно
        }
        if (!next && idx !== -1) {
          items.splice(idx, 1);
        }
        return { ...(old ?? {}), items };
      });

      // 2) Помечаем/снимаем isFavorite в любых кэших со списками проектов
      const flipEverywhere = (data: any) => {
        if (!data) return data;
        if (Array.isArray(data)) {
          return data.map(mark);
        }
        if (Array.isArray(data?.items)) {
          return { ...data, items: data.items.map(mark) };
        }
        return data;
      };
      const mark = (p: any) =>
        String(p?.id) === String(projectId) ? { ...p, isFavorite: next } : p;

      qc
        .getQueryCache()
        .findAll()
        .forEach((q) => {
          const key = q.queryKey as any[];
          // помечаем в наиболее типичных кейсах
          const isProjectsList =
            key[0] === "projects" ||
            key[0] === "rec-projects" ||
            key[0] === "my-projects" ||
            (key[0] === "favorites" && key[1] === "projects");

          if (isProjectsList) {
            const d = q.state.data as any;
            if (d) qc.setQueryData(key, flipEverywhere(d));
          }
        });

      return { prevFav };
    },

    // если бэкенд отказал — откатываем избранные
    onError: (_err, _vars, ctx) => {
      if (ctx?.prevFav) {
        qc.setQueryData(["favorites", "projects", { take: 9999 }], ctx.prevFav);
      }
    },

    // а затем синхронизируемся «по-честному»
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["favorites", "projects"] });
      qc.invalidateQueries({ queryKey: ["rec-projects"] });
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["my-projects"] });
    },
  });

  return { favoriteIds, toggleFavorite: toggle.mutateAsync, loading: favQ.isLoading };
}
