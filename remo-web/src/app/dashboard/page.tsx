"use client";

import { useQuery } from "@tanstack/react-query";
import { getMe } from "@/lib/me";
import Link from "next/link";

export default function DashboardHome() {
    const { data: me } = useQuery({ queryKey: ["me"], queryFn: getMe });

    if (!me) return <div className="p-6">Загрузка…</div>;

    if (me.role === "CLIENT") {
        return (
            <div className="space-y-6">
                <h1 className="text-2xl font-semibold">Мой кабинет</h1>
                <div className="grid sm:grid-cols-2 gap-4">
                    <div className="rounded-2xl border bg-white p-4">
                        <div className="font-medium mb-1">Быстрые действия</div>
                        <div className="text-sm text-neutral-600 mb-3">
                            Создайте проект и получите отклики от исполнителей.
                        </div>
                        <Link href="/projects/new" className="inline-flex items-center px-4 h-10 rounded-lg bg-black text-white">
                            Создать проект
                        </Link>
                    </div>
                    <div className="rounded-2xl border bg-white p-4">
                        <div className="font-medium mb-1">Мои проекты</div>
                        <div className="text-sm text-neutral-600 mb-3">
                            Управляйте проектами, редактируйте, добавляйте фото.
                        </div>
                        <Link href="/dashboard/projects" className="underline">Перейти в «Мои проекты»</Link>
                    </div>
                </div>
            </div>
        );
    }

    if (me.role === "CONTRACTOR") {
        return (
            <div className="space-y-4">
                <h1 className="text-2xl font-semibold">Кабинет исполнителя</h1>
                <div className="rounded-2xl border bg-white p-4">
                    <div className="font-medium">Скоро тут появится: лента проектов, фильтры по категориям и городам, статус подписки.</div>
                </div>
            </div>
        );
    }

    if (me.role === "ADMIN") {
        return (
            <div className="space-y-4">
                <h1 className="text-2xl font-semibold">Админ-панель</h1>
                <div className="rounded-2xl border bg-white p-4">
                    <div className="font-medium">Скоро: управление пользователями, модерация проектов и жалоб.</div>
                </div>
            </div>
        );
    }

    return <div className="p-6">Роль не определена</div>;
}
