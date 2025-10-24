// src/app/dashboard/recommendations/page.tsx
"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ContactClientButton } from "@/components/chat/ContactClientButton";
import { useProjectActivity } from "@/stores/projectActivity";
import { fetchRecommendedProjectsForMe, type RecProject } from "@/lib/recommendations";
import { useAuth } from "@/stores/auth";
import { ProjectCard } from "@/components/ProjectCard";

export default function RecommendationsPage() {
  const { me } = useAuth();
  const isContractor = me?.role === "CONTRACTOR";
  const [city, setCity] = useState<string>("");
  const { isContacted } = useProjectActivity();

  const query = useQuery({
    queryKey: ["rec", "me", "projects", city || null, 20],
    queryFn: () => fetchRecommendedProjectsForMe({ city: city || undefined, take: 20 }),
    enabled: Boolean(isContractor),
  });

  const all: RecProject[] = query.data?.items ?? [];
  const items = all.filter((p) => !isContacted(p.id));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Рекомендованные проекты</h1>
        <div className="flex items-center gap-2">
          <Input
            placeholder="Город…"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="h-10 w-48"
          />
          <Button variant="secondary" onClick={() => query.refetch()}>
            Обновить
          </Button>
        </div>
      </header>

      {query.isLoading && (
        <div className="text-center py-12 text-neutral-500">Загрузка…</div>
      )}

      {!query.isLoading && items.length === 0 && (
        <div className="text-center py-12 text-neutral-600">
          Пока нет рекомендаций
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {items.map((p) => (
          <ProjectCard
            key={p.id}
            id={p.id}
            title={p.title || `Проект #${p.id}`}
            description={p.description}
            city={p.city}
            budget={p.budget}
            categories={p.categories}
            photos={p.photos}
            actions={
              isContractor ? (
                <>
                  <ContactClientButton projectId={p.id} />
                </>
              ) : undefined
            }
          />
        ))}
      </div>
    </div>
  );
}
