// src/components/FavoriteButton.tsx
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Heart } from "lucide-react";
import {
  addProjectToFavorites,
  removeProjectFromFavorites,
  addContractorToFavorites,
  removeContractorFromFavorites,
} from "@/lib/favorites";

type Props = {
  id: string;
  kind: "project" | "contractor";
  initial?: boolean;
  size?: "sm" | "md";
  className?: string;
  /** какие ключи инвалидировать после успешного тумблера */
  invalidate?: Array<unknown>;
};

export default function FavoriteButton({
  id,
  kind,
  initial = false,
  size = "md",
  className,
  invalidate = [],
}: Props) {
  const qc = useQueryClient();
  const [on, setOn] = useState<boolean>(initial);

  const mut = useMutation({
    mutationFn: async (v: boolean) => {
      if (kind === "project") return v ? addProjectToFavorites(id) : removeProjectFromFavorites(id);
      return v ? addContractorToFavorites(id) : removeContractorFromFavorites(id);
    },
    onSuccess: () => {
      // Обновляем списки «Избранного» и те ключи, что передали
      qc.invalidateQueries({ queryKey: ["favorites", "projects"] });
      qc.invalidateQueries({ queryKey: ["favorites", "contractors"] });
      invalidate.forEach((k) => qc.invalidateQueries({ queryKey: k as any }));
    },
    onError: () => setOn((prev) => !prev), // откат оптимистики
  });

  const toggle = () => {
    setOn((p) => !p);
    mut.mutate(!on);
  };

  const px = size === "sm" ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-sm";
  const active = on ? "bg-black text-white" : "bg-white text-black hover:bg-neutral-50";

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={mut.isPending}
      className={`inline-flex items-center gap-1 rounded-full border ${px} ${active} ${className ?? ""}`}
      aria-pressed={on}
      aria-label={on ? "Убрать из избранного" : "Добавить в избранное"}
      title={on ? "Убрать из избранного" : "В избранное"}
    >
      <Heart className={`h-4 w-4 ${on ? "fill-current" : ""}`} />
      <span>{on ? "В избранном" : "В избранное"}</span>
    </button>
  );
}
