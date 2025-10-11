"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listMyProjects } from "@/lib/projects";
import Link from "next/link";

const STATUS = ["OPEN","IN_TALK","CLOSED","ARCHIVED"] as const;

export default function MyProjectsPage() {
    const [status, setStatus] = useState<string>("ALL");
    const [qCity, setQCity] = useState("");
    const [page, setPage] = useState(1);

    const { data, isLoading } = useQuery({
        queryKey: ["my-projects", { status, qCity, page }],
        queryFn: () => listMyProjects({ status: status === "ALL" ? undefined : status, city: qCity || undefined, page, limit: 20 }),
    });

    const total = data?.total || 0;
    const pages = useMemo(() => Math.max(1, Math.ceil(total / (data?.limit || 20))), [total, data?.limit]);

    return (
        <div className="space-y-4">
            <h1 className="text-2xl font-semibold">Мои проекты</h1>

            <div className="flex flex-wrap gap-2 items-center">
                <select className="h-10 rounded-lg border px-3" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
                    <option value="ALL">Все статусы</option>
                    {STATUS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <input
                    value={qCity}
                    onChange={(e) => { setQCity(e.target.value); setPage(1); }}
                    placeholder="Город"
                    className="h-10 rounded-lg border px-3"
                />
            </div>

            <div className="rounded-2xl border bg-white">
                {isLoading ? (
                    <div className="p-6">Загрузка…</div>
                ) : (data?.data?.length ? (
                    <ul className="divide-y">
                        {data.data.map((p: any) => (
                            <li key={p.id} className="p-4 flex items-start justify-between gap-4">
                                <div>
                                    <div className="font-medium">{p.title}</div>
                                    <div className="text-sm text-neutral-600 line-clamp-2">{p.description}</div>
                                    <div className="text-xs mt-1 text-neutral-500">
                                        {p.city || "—"} • {p.placeType} • статус: {p.status}
                                    </div>
                                </div>
                                <div className="flex gap-2 shrink-0">
                                    <Link className="underline" href={`/projects/${p.id}`}>Открыть</Link>
                                    <Link className="underline" href={`/projects/${p.id}/edit`}>Редактировать</Link>
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <div className="p-6 text-neutral-600">Нет проектов по фильтрам.</div>
                ))}
            </div>

            {/* пагинация */}
            {pages > 1 && (
                <div className="flex gap-2 items-center">
                    <button
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="px-3 h-9 rounded-lg border disabled:opacity-50"
                    >
                        Назад
                    </button>
                    <div className="text-sm">Стр. {page} из {pages}</div>
                    <button
                        disabled={page >= pages}
                        onClick={() => setPage((p) => Math.min(pages, p + 1))}
                        className="px-3 h-9 rounded-lg border disabled:opacity-50"
                    >
                        Вперёд
                    </button>
                </div>
            )}
        </div>
    );
}
