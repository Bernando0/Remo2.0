// app/projects/[id]/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { getProject, listAttachments } from "@/lib/projects";
import { Button } from "@/components/ui/button";

// --- утилита чтения роли/юзера из accessToken
type Role = "CLIENT" | "CONTRACTOR" | "ADMIN";
function useAuthInfo() {
    const [me, setMe] = useState<{ sub: string | null; role: Role | null }>({ sub: null, role: null });
    useEffect(() => {
        try {
            const t = localStorage.getItem("accessToken");
            if (!t) return;
            const [, b64] = t.split(".");
            const json = JSON.parse(atob(b64.replace(/-/g, "+").replace(/_/g, "/")));
            setMe({ sub: json.sub ?? null, role: json.role ?? null });
        } catch {
            setMe({ sub: null, role: null });
        }
    }, []);
    return me;
}

// --- простые UI кирпичики
function Badge({ children, intent = "default" }: { children: React.ReactNode; intent?: "default" | "green" | "blue" | "amber" | "gray" }) {
    const map: Record<string, string> = {
        default: "bg-neutral-100 text-neutral-700",
        green: "bg-emerald-100 text-emerald-700",
        blue: "bg-blue-100 text-blue-700",
        amber: "bg-amber-100 text-amber-700",
        gray: "bg-neutral-100 text-neutral-700",
    };
    return <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${map[intent]}`}>{children}</span>;
}
function Stat({ label, value }: { label: string; value?: React.ReactNode }) {
    return (
        <div className="rounded-xl border bg-white p-4">
            <div className="text-xs text-neutral-500">{label}</div>
            <div className="mt-1 text-sm font-medium">{value ?? "—"}</div>
        </div>
    );
}

export default function ProjectPage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const me = useAuthInfo();

    const { data: project, isLoading: loadingProject } = useQuery({ queryKey: ["project", id], queryFn: () => getProject(id) });
    const { data: attachments = [], isLoading: loadingAtt } = useQuery({ queryKey: ["attachments", id], queryFn: () => listAttachments(id) });

    const isOwner = useMemo(() => !!project && !!me.sub && project.clientId === me.sub, [project, me.sub]);

    const statusIntent: Record<string, "blue" | "green" | "amber" | "gray"> = { OPEN: "blue", IN_TALK: "amber", CLOSED: "green", ARCHIVED: "gray" };
    const placeTypeLabel: Record<string, string> = {
        apartment: "Квартира",
        house: "Дом",
        office: "Офис",
        shop: "Коммерция",
        other: "Другое помещение",
    };

    const budget = useMemo(() => {
        if (!project) return "—";
        const { budgetMin, budgetMax } = project as any;
        if (budgetMin && budgetMax) return `${budgetMin.toLocaleString()}–${budgetMax.toLocaleString()} ₸`;
        if (budgetMin) return `от ${budgetMin.toLocaleString()} ₸`;
        if (budgetMax) return `до ${budgetMax.toLocaleString()} ₸`;
        return "не указан";
    }, [project]);

    const created = useMemo(() => {
        if (!project?.createdAt) return "—";
        return new Date(project.createdAt).toLocaleString("ru-RU", { year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" });
    }, [project]);

    // лайтбокс
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    if (loadingProject) return <div className="p-6">Загрузка…</div>;
    if (!project) return <div className="p-6 text-red-600">Проект не найден</div>;

    return (
        <main className="mx-auto max-w-5xl p-6 space-y-6">
            {/* header */}
            <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                    <h1 className="text-2xl font-semibold">{project.title}</h1>
                    <div className="flex flex-wrap gap-2">
                        <Badge intent={statusIntent[project.status] ?? "gray"}>{project.status}</Badge>
                        <Badge>{placeTypeLabel[project.placeType] ?? project.placeType}</Badge>
                    </div>
                </div>

                <div className="flex gap-2">
                    {/* Только подрядчик */}
                    {me.role === "CONTRACTOR" && (
                        <Button onClick={() => router.push(`/chat/start?projectId=${id}`)}>Связаться по проекту</Button>
                    )}
                    {/* Для клиента (владельца) – переход к поиску подрядчика */}
                    {isOwner && me.role === "CLIENT" && (
                        <Button onClick={() => router.push(`/contractors?projectId=${id}`)}>Найти подрядчика</Button>
                    )}
                    {/* Редактирование для владельца и админа */}
                    {(isOwner || me.role === "ADMIN") && (
                        <Button variant="outline" onClick={() => router.push(`/projects/${id}/edit`)}>Редактировать</Button>
                    )}
                </div>
            </header>

            {/* основные характеристики */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Stat label="Город" value={project.city} />
                <Stat label="Площадь" value={project.areaM2 ? `${project.areaM2} м²` : "—"} />
                <Stat label="Бюджет" value={budget} />
                <Stat label="Создан" value={created} />
            </section>

            {/* категории */}
            {project.categories?.length > 0 && (
                <section className="rounded-xl border bg-white p-5">
                    <h2 className="font-medium mb-2">Категории</h2>
                    <div className="flex flex-wrap gap-2">
                        {project.categories.map((c: any) => (
                            <Badge key={c.id}>{c.name}</Badge>
                        ))}
                    </div>
                </section>
            )}

            {/* описание */}
            <section className="rounded-xl border bg-white p-5">
                <h2 className="font-medium mb-2">Описание</h2>
                <p className="text-sm leading-6 whitespace-pre-wrap">{project.description}</p>
            </section>

            {/* фотографии */}
            <section className="rounded-xl border bg-white p-5">
                <h2 className="font-medium">Фотографии</h2>
                {loadingAtt ? (
                    <div className="mt-3 text-sm text-neutral-500">Загрузка фото…</div>
                ) : attachments.length ? (
                    <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                        {attachments.map((a: any) => (
                            <figure key={a.id} className="relative">
                                <button
                                    type="button"
                                    className="block w-full"
                                    onClick={() => setPreviewUrl(a.url)}
                                    title="Открыть"
                                >
                                    <img
                                        src={a.url}
                                        alt=""
                                        className="h-40 w-full object-cover rounded-lg border"
                                    />
                                </button>
                                {a.isCover && (
                                    <span className="absolute top-2 left-2 rounded-md bg-black/70 text-white text-[10px] px-2 py-1">
                    Обложка
                  </span>
                                )}
                            </figure>
                        ))}
                    </div>
                ) : (
                    <div className="mt-3 text-sm text-neutral-500">Пока нет фотографий.</div>
                )}
            </section>

            {/* Лайтбокс */}
            {previewUrl && (
                <div
                    className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
                    onClick={() => setPreviewUrl(null)}
                >
                    <img
                        src={previewUrl}
                        alt=""
                        className="max-h-[90vh] max-w-[95vw] rounded-xl shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    />
                    <button
                        type="button"
                        className="absolute top-4 right-4 h-10 px-4 rounded-lg bg-white/90 hover:bg-white text-sm font-medium"
                        onClick={() => setPreviewUrl(null)}
                    >
                        Закрыть
                    </button>
                </div>
            )}
        </main>
    );
}
