"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { listMyProjects, type Project } from "@/lib/projects";
import Link from "next/link";

const cityToString = (raw: any) =>
  typeof raw === "string"
    ? raw
    : raw
    ? raw.nameRu || raw.name || raw.slug || ""
    : "";

export default function ProjectPickerDialog({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (projectId: string) => void;
}) {
  const { data = [], isLoading, refetch } = useQuery<Project[]>({
    queryKey: ["my-projects", { take: 100 }],
    queryFn: () => listMyProjects({ take: 100 }),
    enabled: open,
  });

  useEffect(() => {
    if (open) refetch();
  }, [open, refetch]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white p-4 sm:p-5 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-lg font-semibold">Выберите проект</div>
          <button
            className="rounded-md px-3 py-1 text-sm text-neutral-600 hover:bg-neutral-100"
            onClick={onClose}
          >
            Закрыть
          </button>
        </div>

        {isLoading && <div className="p-3 text-sm text-neutral-600">Загрузка…</div>}

        {!isLoading && data.length === 0 && (
          <div className="space-y-3 p-3 text-sm text-neutral-700">
            <div>У вас пока нет проектов.</div>
            <Link
              href="/projects/new"
              className="inline-flex h-10 items-center rounded-lg bg-black px-4 text-white"
              onClick={onClose}
            >
              Создать проект
            </Link>
          </div>
        )}

        {!isLoading && data.length > 0 && (
          <ul className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
            {data.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onPick(p.id)}
                  className="w-full rounded-xl border p-3 text-left hover:bg-neutral-50"
                >
                  <div className="font-medium">{p.title}</div>
                  <div className="text-xs text-neutral-500">
  {cityToString((p as any).cityName ?? (p as any).city) || "Город не указан"}
</div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
