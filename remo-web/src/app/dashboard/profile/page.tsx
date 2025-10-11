// app/(dashboard)/profile/page.tsx
"use client";

import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getMe, updateProfile, changePassword } from "@/lib/me";
import { getMyContractor, listMyPortfolio, listMyReviews } from "@/lib/contractor"; // <— добавь эти хелперы
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

type Role = "CLIENT" | "CONTRACTOR" | "ADMIN";

function Stars({ rating }: { rating: number }) {
    const r = Math.max(0, Math.min(5, Math.round(rating)));
    return (
        <span className="text-amber-500 text-sm">
      {"★".repeat(r)}{"☆".repeat(5 - r)}
    </span>
    );
}

export default function ProfilePage() {
    const qc = useQueryClient();
    const router = useRouter();

    const { data: me } = useQuery({ queryKey: ["me"], queryFn: getMe });

    // базовые поля профиля (для всех)
    const [name, setName] = useState(me?.name || "");
    const [city, setCity] = useState(me?.city || "");

    const updMut = useMutation({
        mutationFn: () => updateProfile({ name, city }),
        onSuccess: () => {
            toast.success("Профиль обновлён");
            qc.invalidateQueries({ queryKey: ["me"] });
        },
        onError: (e: any) => toast.error(e?.response?.data?.message ?? "Ошибка"),
    });

    // смена пароля (для всех)
    const [oldPass, setOldPass] = useState("");
    const [newPass, setNewPass] = useState("");
    const passMut = useMutation({
        mutationFn: () => changePassword({ oldPassword: oldPass, newPassword: newPass }),
        onSuccess: () => {
            toast.success("Пароль изменён");
            setOldPass("");
            setNewPass("");
        },
        onError: (e: any) => toast.error(e?.response?.data?.message ?? "Ошибка"),
    });

    // данные исполнителя (дополнительно)
    const isContractor = (me?.role as Role) === "CONTRACTOR";

    const { data: contractor } = useQuery({
        queryKey: ["contractor", "me"],
        queryFn: getMyContractor,
        enabled: isContractor,
    });

    const { data: portfolio = [] } = useQuery({
        queryKey: ["contractor", "me", "portfolio"],
        queryFn: listMyPortfolio,
        enabled: isContractor,
    });

    const { data: reviews = [] } = useQuery({
        queryKey: ["contractor", "me", "reviews"],
        queryFn: listMyReviews,
        enabled: isContractor,
    });

    const cover = useMemo(() => portfolio.find((p: any) => p.isCover) || null, [portfolio]);

    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    if (!me) return <div className="p-6">Загрузка…</div>;

    return (
        <div className="space-y-10">
            {/* === Профиль исполнителя (верхняя витрина) === */}
            {isContractor && (
                <section className="space-y-6">
                    {/* Обложка */}
                    <div className="relative h-56 w-full rounded-2xl overflow-hidden border bg-neutral-100">
                        {cover ? (
                            <img src={cover.url} alt="cover" className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-neutral-500">
                                Нет обложки
                            </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                        <div className="absolute bottom-4 left-5 text-white drop-shadow">
                            <h1 className="text-2xl font-semibold">{contractor?.fullName || me.name || "Исполнитель"}</h1>
                            <div className="text-sm opacity-90">{me.city || "Город не указан"}</div>
                        </div>
                        <Button
                            className="absolute top-4 right-4"
                            variant="secondary"
                            onClick={() => router.push("/contractor/edit")}
                        >
                            Редактировать профиль
                        </Button>
                    </div>

                    {/* Категории */}
                    {contractor?.categories?.length ? (
                        <div className="flex flex-wrap gap-2">
                            {contractor.categories.map((c: any) => (
                                <span
                                    key={c.id}
                                    className="px-3 py-1 bg-neutral-100 rounded-full text-sm border"
                                >
                  {c.name}
                </span>
                            ))}
                        </div>
                    ) : (
                        <div className="text-sm text-neutral-500">Категории не указаны</div>
                    )}

                    {/* Галерея работ */}
                    <div className="rounded-2xl border bg-white p-5">
                        <div className="flex items-center justify-between mb-3">
                            <h2 className="font-medium">Портфолио</h2>
                        </div>

                        {portfolio.length ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                                {portfolio.map((a: any) => (
                                    <figure key={a.id} className="relative">
                                        <img
                                            src={a.url}
                                            alt=""
                                            className="h-40 w-full object-cover rounded-lg border cursor-zoom-in"
                                            onClick={() => setPreviewUrl(a.url)}
                                        />
                                        {a.isCover && (
                                            <span className="absolute top-2 left-2 rounded-md bg-black/70 text-white text-[10px] px-2 py-1">
                        Обложка
                      </span>
                                        )}
                                    </figure>
                                ))}
                            </div>
                        ) : (
                            <div className="text-sm text-neutral-500">Фото пока нет.</div>
                        )}
                    </div>

                    {/* Описание */}
                    <div className="rounded-2xl border bg-white p-5">
                        <h2 className="font-medium mb-2">О себе</h2>
                        <p className="text-sm leading-6 whitespace-pre-wrap">
                            {contractor?.description || "Описание пока не заполнено."}
                        </p>
                    </div>

                    {/* Отзывы */}
                    <div className="rounded-2xl border bg-white p-5">
                        <h2 className="font-medium mb-4">Отзывы</h2>
                        {reviews.length ? (
                            <div className="space-y-4">
                                {reviews.map((r: any) => (
                                    <div key={r.id} className="border rounded-xl p-3">
                                        <div className="flex items-center justify-between">
                                            <strong className="text-sm">{r.authorName || "Клиент"}</strong>
                                            <Stars rating={r.rating ?? 0} />
                                        </div>
                                        <p className="text-sm mt-2">{r.comment}</p>
                                        <div className="text-xs text-neutral-500 mt-1">
                                            {r.createdAt ? new Date(r.createdAt).toLocaleDateString("ru-RU") : ""}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-sm text-neutral-500">Пока нет отзывов.</p>
                        )}
                    </div>
                </section>
            )}

            {/* === Общие настройки профиля (для всех ролей) === */}
            <section className="space-y-8">
                <div>
                    <h2 className="text-xl font-semibold mb-4">Личные данные</h2>
                    <div className="rounded-2xl border bg-white p-4 space-y-3 max-w-lg">
                        <label className="block">
                            <div className="text-sm text-neutral-600 mb-1">Имя</div>
                            <Input
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Ваше имя"
                            />
                        </label>
                        <label className="block">
                            <div className="text-sm text-neutral-600 mb-1">Город</div>
                            <Input
                                value={city}
                                onChange={(e) => setCity(e.target.value)}
                                placeholder="Алматы"
                            />
                        </label>
                        <Button onClick={() => updMut.mutate()} disabled={updMut.isPending}>
                            {updMut.isPending ? "Сохраняем…" : "Сохранить"}
                        </Button>
                    </div>
                </div>

                <div>
                    <h2 className="text-xl font-semibold mb-4">Смена пароля</h2>
                    <div className="rounded-2xl border bg-white p-4 space-y-3 max-w-lg">
                        <label className="block">
                            <div className="text-sm text-neutral-600 mb-1">Старый пароль</div>
                            <Input
                                type="password"
                                value={oldPass}
                                onChange={(e) => setOldPass(e.target.value)}
                            />
                        </label>
                        <label className="block">
                            <div className="text-sm text-neutral-600 mb-1">Новый пароль</div>
                            <Input
                                type="password"
                                value={newPass}
                                onChange={(e) => setNewPass(e.target.value)}
                            />
                        </label>
                        <Button
                            onClick={() => passMut.mutate()}
                            disabled={passMut.isPending || !oldPass || !newPass}
                        >
                            {passMut.isPending ? "Обновляем…" : "Изменить пароль"}
                        </Button>
                    </div>
                </div>
            </section>

            {/* Лайтбокс для фото */}
            {previewUrl && (
                <div
                    className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
                    onClick={() => setPreviewUrl(null)}
                >
                    <img
                        src={previewUrl}
                        alt=""
                        className="max-h-[90vh] max-w-[90vw] object-contain rounded-lg shadow-2xl"
                    />
                </div>
            )}
        </div>
    );
}
