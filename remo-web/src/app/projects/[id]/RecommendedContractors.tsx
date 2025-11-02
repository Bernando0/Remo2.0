// src/app/projects/[id]/RecommendedContractors.tsx
"use client";

import Link from "next/link";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ContactButton } from "@/components/chat/ContactButton";
import { useAuth } from "@/stores/auth";
import {
  fetchRecommendedContractorsByProject,
  type RecContractor,
} from "@/lib/recommendations";

/** ───── Вспомогательные UI ─────────────────────────────── */
function Gallery3({ photos }: { photos?: string[] }) {
  if (!photos?.length) return null;
  return (
    <div className="mt-3 grid grid-cols-3 gap-2">
      {photos.slice(0, 3).map((src, i) => (
        <div key={i} className="relative h-24 w-full overflow-hidden rounded-lg">
          <Image src={src} alt={`photo-${i}`} fill className="object-cover" />
        </div>
      ))}
    </div>
  );
}

function Chips({ items }: { items?: string[] }) {
  if (!items?.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1">
      {items.map((c, i) => (
        <span
          key={`${c}-${i}`}
          className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-700"
        >
          {c}
        </span>
      ))}
    </div>
  );
}

/** ───── Компонент ──────────────────────────────────────── */
export default function RecommendedContractors({
  projectId,
  // оставляем проп, но не используем — чтобы не ломать вызовы
  projectCityId,
}: {
  projectId: string;
  projectCityId?: string | null;
}) {
  const { me } = useAuth();
  const isContractor = me?.role === "CONTRACTOR";

  const query = useQuery({
    queryKey: ["rec", "project", projectId, "contractors", 12],
    queryFn: () =>
      fetchRecommendedContractorsByProject(projectId, {
        take: 12,
        // никаких фильтров по городу — только то, что подберёт бэк по услугам/категориям
      }),
    enabled: Boolean(projectId),
    retry: (count, err: any) => {
      if (err?.response?.status === 404) return false;
      return count < 2;
    },
    staleTime: 60_000,
  });

  const items: RecContractor[] = query.data?.items ?? [];

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">Рекомендованные исполнители</h3>
        <Button variant="secondary" onClick={() => query.refetch()}>
          Обновить
        </Button>
      </header>

      {query.isLoading && <div>Загрузка…</div>}

      {query.isError && (
        <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          Не удалось загрузить рекомендации
          <div className="mt-1 text-xs text-red-600/80">
            {(query as any)?.error?.response?.status}{" "}
            {(query as any)?.error?.response?.statusText}
          </div>
        </div>
      )}

      {!query.isLoading && !query.isError && items.length === 0 && (
        <div className="text-sm text-neutral-600">
          Пока нет рекомендаций
        </div>
      )}

      <div className="grid gap-3">
        {items.map((c) => (
          <article
            key={c.id}
            className="rounded border bg-white p-4 transition hover:shadow-md"
          >
            <Link href={`/contractors/${c.id}`} className="block">
              <div className="flex items-center justify-between">
                <div className="font-medium">{c.name || `Исполнитель #${c.id}`}</div>

                <div className="flex items-center gap-2">
                  {typeof (c as any).matchScore === "number" && (
                    <div className="text-xs rounded-full bg-neutral-100 px-2 py-0.5">
                      score {(c as any).matchScore.toFixed(2)}
                    </div>
                  )}
                  {typeof c.rating === "number" && (
                    <div className="text-xs rounded-full bg-neutral-100 px-2 py-0.5">
                      ★ {c.rating.toFixed(1)}
                    </div>
                  )}
                </div>
              </div>

              {/* Просто показываем город (если есть), но НЕ фильтруем по нему */}
              <div className="text-sm text-neutral-600">
                {(c as any).cityName ||
                  ((c as any).cityId ? `Город ID: ${(c as any).cityId}` : "Город не указан")}
              </div>

              <Chips items={c.categories} />
              {c.about && (
                <p className="mt-2 line-clamp-3 text-sm text-neutral-700">
                  {c.about}
                </p>
              )}
              <Gallery3 photos={c.photos} />
            </Link>

            <div className="mt-3 flex gap-2">
              {!isContractor && (
                <ContactButton
                  mode="client"
                  projectId={projectId}
                  contractorId={c.id}
                />
              )}
              <Link href={`/contractors/${c.id}`}>
                <Button variant="outline">Профиль</Button>
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
