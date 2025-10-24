// components/ProjectCard.tsx
"use client";

import Link from "next/link";
import Image from "next/image";
import { ReactNode } from "react";

// Делает корректный публичный URL для файлов из /uploads
function makePublicUrl(u?: string | null) {
  if (!u) return "";
  if (u.startsWith("http://") || u.startsWith("https://")) return u;
  const API_HOST = process.env.NEXT_PUBLIC_API_HOST ?? "185.47.167.143";
  const API_PORT = process.env.NEXT_PUBLIC_API_PORT ?? "3005";
  return `http://${API_HOST}:${API_PORT}${u}`;
}

type ProjectCardProps = {
  id: string;
  title: string;
  description?: string;
  city?: string;
  budget?: number;
  categories?: string[];
  photos?: string[];
  propertyType?: string;
  area?: number;
  actions?: ReactNode;
};

const PROPERTY_LABEL: Record<string, string> = {
  APARTMENT: "Квартира",
  HOUSE: "Дом",
  OFFICE: "Офис",
  RETAIL: "Ритейл",
  WAREHOUSE: "Склад",
  OTHER: "Другое",
};

export function ProjectCard({
  id,
  title,
  description,
  city,
  budget,
  categories,
  photos = [],
  propertyType,
  area,
  actions,
}: ProjectCardProps) {
  // Берем первые 3 фото или меньше, если их меньше
  const displayPhotos = photos.slice(0, 3).filter(Boolean);
  const hasPhotos = displayPhotos.length > 0;

  return (
    <article className="rounded-2xl border bg-white overflow-hidden transition hover:shadow-lg">
      <Link href={`/projects/${id}`} className="block">
        {/* Контент карточки */}
        <div className="p-4">
          {/* Заголовок */}
          <h3 className="font-semibold text-base line-clamp-1">
            {title || `Проект #${id}`}
          </h3>

          {/* Описание */}
          {description && (
            <p className="mt-2 text-sm text-neutral-500 line-clamp-3">
              {description}
            </p>
          )}

          {/* Галерея фотографий */}
          {hasPhotos && (
            <div className={`mt-3 grid gap-2 ${displayPhotos.length === 1 ? 'grid-cols-1' : displayPhotos.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
              {displayPhotos.map((src, i) => {
                const url = makePublicUrl(src);
                if (!url) return null;
                return (
                  <div
                    key={`${src}-${i}`}
                    className="relative h-24 w-full overflow-hidden rounded-xl bg-neutral-100"
                  >
                    <Image
                      src={url}
                      alt={`${title} - фото ${i + 1}`}
                      fill
                      sizes="(max-width: 768px) 50vw, 25vw"
                      className="object-cover"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Теги/Категории */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {categories?.slice(0, 2).map((cat, i) => (
              <span
                key={`${cat}-${i}`}
                className="inline-flex items-center rounded-full border bg-white px-3 py-1 text-xs text-neutral-700"
              >
                {cat}
              </span>
            ))}
            {categories && categories.length > 2 && (
              <span className="inline-flex items-center rounded-full border bg-white px-3 py-1 text-xs text-neutral-500">
                +{categories.length - 2}
              </span>
            )}
          </div>
        </div>
      </Link>

      {/* Действия (кнопки) */}
      {actions && (
        <div className="px-4 pb-4 flex gap-2">
          {actions}
        </div>
      )}
    </article>
  );
}
