"use client";

import { useState, useEffect } from "react";
import { Heart } from "lucide-react";
import { useFavoriteProjectIds } from "./useFavoriteProjects";

/**
 * Кнопка для ПРОЕКТОВ. Рендерим где угодно — состояние одно и то же.
 * Пример использования: <FavoriteProjectButton projectId={p.id} className="absolute right-3 top-3" />
 */
export default function FavoriteProjectButton({
  projectId,
  className,
}: {
  projectId: string;
  className?: string;
}) {
  const { favoriteIds, toggleFavorite, loading } = useFavoriteProjectIds();
  const [busy, setBusy] = useState(false);

  const active = favoriteIds.has(String(projectId));

  // блокируем кнопку, пока первоначальный список грузится
  const disabled = loading || busy;

  const onClick = async () => {
    try {
      setBusy(true);
      await toggleFavorite({ projectId, next: !active });
    } finally {
      setBusy(false);
    }
  };

  // простая стилизация «включено/выключено»
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm transition ${
        active
          ? "bg-black text-white border-black"
          : "bg-white text-black hover:bg-neutral-50 border-neutral-300"
      } ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"} ${className ?? ""}`}
      title={active ? "Убрать из избранного" : "В избранное"}
    >
      <Heart
        className={`h-[18px] w-[18px] ${active ? "fill-current" : ""}`}
        aria-hidden
      />
      {active ? "В избранном" : "В избранное"}
    </button>
  );
}
