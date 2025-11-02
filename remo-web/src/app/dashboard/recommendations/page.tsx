// src/app/dashboard/recommendations/page.tsx
"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ContactClientButton } from "@/components/chat/ContactClientButton";
import { useProjectActivity } from "@/stores/projectActivity";
import {
  fetchRecommendedProjectsByContractor,
  type RecProject,
} from "@/lib/recommendations";
import { useAuth } from "@/stores/auth";
import { ProjectCard } from "@/components/ProjectCard";
import { getMyContractor, type ContractorProfile } from "@/lib/contractor";

export default function RecommendationsPage() {
  const { me } = useAuth();
  const isContractor = me?.role === "CONTRACTOR";

  // Фильтр по ID города (клиентская фильтрация после запроса)
  const [cityId, setCityId] = useState<string>("");

  // Нужен ИМЕННО contractorId, а не me.id
  const contractorQ = useQuery<ContractorProfile>({
    queryKey: ["contractor", "me"],
    queryFn: getMyContractor,
    enabled: Boolean(isContractor),
    staleTime: 60_000,
  });

  const contractorId = contractorQ.data?.id; // Вот то, что нужно для роута

  const { isContacted } = useProjectActivity();

  const recQ = useQuery({
    queryKey: ["rec", "projects", "by-contractor", contractorId, cityId || null, 20],
    enabled: Boolean(isContractor && contractorId),
    queryFn: () =>
      fetchRecommendedProjectsByContractor(String(contractorId!), {
        take: 20,
        // cityId идёт только в клиентскую фильтрацию внутри fetch* (бек его не принимает)
        cityId: cityId || undefined,
      }),
    staleTime: 60_000,
  });

  const all: RecProject[] = recQ.data?.items ?? [];
  const items = all.filter((p) => !isContacted(p.id));

  if (!isContractor) {
    return (
      <div className="p-6 text-sm text-neutral-600">
        Рекомендации проектов доступны только для роли «Подрядчик».
      </div>
    );
  }

  if (contractorQ.isLoading) {
    return <div className="p-6 text-neutral-500">Загрузка профиля исполнителя…</div>;
  }

  if (!contractorId) {
    return (
      <div className="p-6 text-sm text-red-600">
        Не найден профиль исполнителя. Создайте/заполните профиль, чтобы получать рекомендации.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Рекомендованные проекты</h1>
        <div className="flex items-center gap-2">
          <Input
            placeholder="ID города…"
            value={cityId}
            onChange={(e) => setCityId(e.target.value)}
            className="h-10 w-56"
          />
          <Button variant="secondary" onClick={() => recQ.refetch()}>
            Обновить
          </Button>
        </div>
      </header>

      {recQ.isLoading && (
        <div className="text-center py-12 text-neutral-500">Загрузка…</div>
      )}

      {!recQ.isLoading && items.length === 0 && (
        <div className="text-center py-12 text-neutral-600">Пока нет рекомендаций</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {items.map((p) => (
          <ProjectCard
            key={p.id}
            id={p.id}
            title={p.title || `Проект #${p.id}`}
            description={p.description}
            city={p.city}      // отображаем имя города
            budget={p.budget}
            categories={p.categories}
            photos={p.photos}
            actions={<ContactClientButton projectId={p.id} />}
          />
        ))}
      </div>
    </div>
  );
}
