// src/app/projects/[id]/RecommendedContractors.tsx
"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ContactButton } from "@/components/chat/ContactButton";
import {
  fetchRecommendedContractorsForProject,
  type RecContractor,
} from "@/lib/recommendations";
import { useAuth } from "@/stores/auth";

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

export default function RecommendedContractors({
  projectId,
}: {
  projectId: string;
}) {
  const { me } = useAuth();
  const isContractor = me?.role === "CONTRACTOR";
  const [city, setCity] = useState<string>("");

  const query = useQuery({
    queryKey: ["rec", "project", projectId, "contractors", city || null, 12],
    queryFn: () =>
      fetchRecommendedContractorsForProject(projectId, {
        city: city || undefined,
        take: 12,
      }),
    enabled: Boolean(projectId),
  });

  const items: RecContractor[] = query.data?.items ?? [];

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">Рекомендованные исполнители</h3>
        <div className="flex items-center gap-2">
          <Input
            placeholder="Город…"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="h-9 w-40"
          />
          <Button variant="secondary" onClick={() => query.refetch()}>
            Обновить
          </Button>
        </div>
      </header>

      {query.isLoading && <div>Загрузка…</div>}
      {!query.isLoading && items.length === 0 && (
        <div className="text-sm text-neutral-600">Пока нет рекомендаций</div>
      )}

      <div className="grid gap-3">
        {items.map((c) => (
          <article
            key={c.id}
            className="rounded border bg-white p-4 transition hover:shadow-md"
          >
            <Link href={`/contractors/${c.id}`} className="block">
              <div className="flex items-center justify-between">
                <div className="font-medium">
                  {c.name || `Исполнитель #${c.id}`}
                </div>
                {typeof c.rating === "number" && (
                  <div className="text-xs rounded-full bg-neutral-100 px-2 py-0.5">
                    ★ {c.rating.toFixed(1)}
                  </div>
                )}
              </div>

              <div className="text-sm text-neutral-600">
                {c.city || "Город не указан"}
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
              {/* Кнопка для связи клиента с исполнителем */}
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