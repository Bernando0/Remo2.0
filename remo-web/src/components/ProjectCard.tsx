// components/ProjectCard.tsx
"use client";

import Link from "next/link";
import Image from "next/image";
import { ReactNode, MouseEvent } from "react";
import FavoriteButton from "@/components/FavoriteButton"; // ← добавили

/** Склеиваем относительные пути из API в публичные URL */
function makePublicUrl(u?: string | null) {
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  const API_HOST = process.env.NEXT_PUBLIC_API_HOST ?? "185.47.167.143";
  const API_PORT = process.env.NEXT_PUBLIC_API_PORT ?? "3005";
  const base = `http://${API_HOST}:${API_PORT}`;
  return `${base}${u.startsWith("/") ? "" : "/"}${u}`;
}

type ProjectCardProps = {
  id: string;
  title?: string | null;
  description?: string | null;
  city?: string | null;
  budget?: number | null;
  categories?: any[];      // строки или объекты с name/nameRu/title/slug
  photos?: string[] | null;
  propertyType?: string | null;
  area?: number | null;
  actions?: ReactNode;

  /** Новые опции избранного */
  showFavorite?: boolean;          // показать кнопку
  favoriteInitial?: boolean;       // изначально в избранном?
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
  showFavorite = true,
  favoriteInitial = false,
}: ProjectCardProps) {
  // 1) Фото: показываем до 3 превью
  const displayPhotos =
    Array.isArray(photos) ? photos.filter(Boolean).slice(0, 3) : [];
  const hasPhotos = displayPhotos.length > 0;

  // 2) Категории: превращаем в безопасный список имён
  const safeCategories: string[] = (Array.isArray(categories) ? categories : [])
    .map((cat) => {
      if (typeof cat === "string") return cat;
      if (cat && typeof cat === "object") {
        return (
          (cat as any).nameRu ||
          (cat as any).name ||
          (cat as any).title ||
          (cat as any).slug ||
          ""
        );
      }
      return "";
    })
    .filter((s) => s && s.trim().length > 0);

  // 3) Сетка для фото (1/2/3)
  const photosCols =
    displayPhotos.length === 1
      ? "grid-cols-1"
      : displayPhotos.length === 2
      ? "grid-cols-2"
      : "grid-cols-3";

  // чтобы клик по сердцу не проваливался в <Link>
  const stop = (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
  };

  return (
    <article className="relative rounded-2xl border bg-white overflow-hidden transition hover:shadow-lg">
      {/* Избранное в правом верхнем углу */}
      {showFavorite && (
        <div className="absolute right-3 top-3 z-10">
          <div onMouseDown={stop} onClick={stop}>
            <FavoriteButton
              id={id}
              kind="project"
              initial={favoriteInitial}
              size="sm"
              invalidate={[["favorites", "projects"]]}
            />
          </div>
        </div>
      )}

      <Link href={`/projects/${id}`} className="block">
        <div className="p-4 space-y-3">
          {/* Заголовок */}
          <h3 className="font-semibold text-base line-clamp-1">
            {title?.toString() || `Проект #${id}`}
          </h3>

          {/* Описание */}
          {description && (
            <p className="text-sm text-neutral-600 line-clamp-3">
              {String(description)}
            </p>
          )}

          {/* Галерея фото */}
          {hasPhotos && (
            <div className={`grid ${photosCols} gap-2`}>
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
                      alt={`${title || "Проект"} — фото ${i + 1}`}
                      fill
                      sizes="(max-width: 768px) 50vw, 25vw"
                      className="object-cover"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Пилюли: тип, площадь, категории (+N) */}
          {(safeCategories.length > 0 || propertyType || typeof area === "number") && (
            <div className="flex flex-wrap gap-2">
              {propertyType && (
                <span className="inline-flex items-center rounded-full border bg-white px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-neutral-800">
                  {PROPERTY_LABEL[propertyType] ?? propertyType}
                </span>
              )}

              {typeof area === "number" && (
                <span className="inline-flex items-center rounded-full border bg-white px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-neutral-800">
                  {area} м²
                </span>
              )}

              {safeCategories.slice(0, 2).map((name, i) => (
                <span
                  key={`cat-${i}-${name}`}
                  className="inline-flex items-center rounded-full border bg-white px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-neutral-800"
                >
                  {name}
                </span>
              ))}

              {safeCategories.length > 2 && (
                <span className="inline-flex items-center rounded-full border bg-white px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-neutral-500">
                  +{safeCategories.length - 2}
                </span>
              )}
            </div>
          )}

          {/* Низ карточки (город/бюджет) — опционально */}
          {(city || typeof budget === "number") && (
            <div className="mt-1 flex items-center gap-4 text-[13px] text-neutral-700">
              {typeof budget === "number" && (
                <span className="inline-flex items-center gap-1">
                  <span className="rounded-md bg-neutral-100 px-1.5 py-[2px] font-semibold">
                    {budget.toLocaleString("ru-KZ")} ₸
                  </span>
                </span>
              )}
              {city && <span className="truncate">{city}</span>}
            </div>
          )}
        </div>
      </Link>

      {/* Кнопки действий, если нужны */}
      {actions && <div className="px-4 pb-4 flex gap-2">{actions}</div>}
    </article>
  );
}

export default ProjectCard;
