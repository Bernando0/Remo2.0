"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { ContractorListItem } from "@/lib/contractors";
import ProjectPickerDialog from "@/components/contractor/ProjectPickerDialog";
import { startConversation } from "@/lib/chat";

type CatLike = { id?: string; name?: string };

/** Собираем названия категорий из разных форматов ContractorListItem */
function deriveCategoryNames(c: ContractorListItem): string[] {
  const names = new Set<string>();

  // 1) Плоское поле categories: [{ id, name }]
  if (Array.isArray((c as any).categories)) {
    for (const cat of (c as any).categories as CatLike[]) {
      if (cat?.name) names.add(cat.name.trim());
    }
  }

  // 2) services: у каждого могут быть:
  //    - categories: [{ id, name }]
  //    - selectedCategories: [{ category: { id, name } }]
  //    - categoryIds: string[]
  if (Array.isArray((c as any).services)) {
    for (const svc of (c as any).services as any[]) {
      // 2a) categories по имени
      if (Array.isArray(svc?.categories)) {
        for (const cat of svc.categories as CatLike[]) {
          if (cat?.name) names.add(cat.name.trim());
        }
      }
      // 2b) selectedCategories.category.name
      if (Array.isArray(svc?.selectedCategories)) {
        for (const sc of svc.selectedCategories as any[]) {
          const n = sc?.category?.name;
          if (n) names.add(String(n).trim());
        }
      }
    }

    // 2c) categoryIds -> пробуем замапить через справочник категорий внутри svc.service?.categories
    for (const svc of (c as any).services as any[]) {
      if (!Array.isArray(svc?.categoryIds) || !svc?.service?.categories) continue;
      const dict: CatLike[] = svc.service.categories;
      const dictById = new Map<string, string>();
      for (const dc of dict) {
        if (dc?.id && dc?.name) dictById.set(String(dc.id), String(dc.name));
      }
      for (const id of svc.categoryIds as any[]) {
        const name = id != null ? dictById.get(String(id)) : undefined;
        if (name) names.add(name.trim());
      }
    }
  }

  return Array.from(names);
}

export default function ContractorCard({ c }: { c: ContractorListItem }) {
  const title = c.name || c.companyName || "Исполнитель";

  // ⚙️ Надёжный сбор чипов (названий категорий)
  const chips = useMemo(() => deriveCategoryNames(c), [c]);

  const router = useRouter();
  const [pickOpen, setPickOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Город (разные возможные форматы)
  const city =
    (c as any)?.city?.nameRu ||
    (c as any)?.city?.name ||
    (c as any)?.city?.slug ||
    (c as any)?.cityName ||
    (typeof (c as any).city === "string" ? (c as any).city : undefined);

  const onPick = async (projectId: string) => {
    try {
      setLoading(true);
      const { conversationId } = await startConversation({
        projectId,
        contractorId: c.id,
        text: "Здравствуйте! Хочу обсудить проект.",
      });
      setPickOpen(false);
      router.push(`/dashboard/chat?c=${encodeURIComponent(conversationId)}`);
    } catch (e) {
      console.error(e);
      setPickOpen(false);
    } finally {
      setLoading(false);
    }
  };

  const visible = chips.slice(0, 3);
  const more = Math.max(0, chips.length - visible.length);

  return (
    <article className="rounded-2xl border bg-white p-4 hover:shadow-md transition-shadow">
      {/* Шапка с аватаром и именем */}
      <Link href={`/contractors/${c.id}`} className="block">
        <div className="flex items-center gap-3 mb-3">
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-neutral-200">
            {c.avatarUrl ? (
              <Image
                src={c.avatarUrl}
                alt={title}
                fill
                sizes="48px"
                className="object-cover"
                unoptimized
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm text-neutral-500">
                {title.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-base leading-tight truncate hover:text-neutral-700">
              {title}
            </div>
            {city && (
              <div className="text-xs text-neutral-500 mt-1 flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {city}
              </div>
            )}
          </div>
        </div>
      </Link>

      {/* Описание */}
      {c.about && (
        <p className="text-sm text-neutral-600 line-clamp-2 mb-3">
          {c.about}
        </p>
      )}

      {/* Категории в виде пилюль */}
      {(visible.length > 0 || more > 0) && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {visible.map((name, i) => (
            <span
              key={`${name}-${i}`}
              className="inline-flex items-center rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-700 border border-neutral-200"
              title={name}
            >
              {name}
            </span>
          ))}
          {more > 0 && (
            <span
              className="inline-flex items-center justify-center rounded-full bg-neutral-200 px-2.5 py-1 text-xs font-semibold text-neutral-600"
              title={chips.slice(3).join(", ")}
            >
              +{more}
            </span>
          )}
        </div>
      )}

      {/* Кнопка действия */}
      

      <ProjectPickerDialog
        open={pickOpen}
        onClose={() => setPickOpen(false)}
        onPick={onPick}
      />
    </article>
  );
}