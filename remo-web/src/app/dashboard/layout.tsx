"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getMe } from "@/lib/me";
import { usePathname } from "next/navigation";

const NavItem = ({ href, label }: { href: string; label: string }) => {
    const pathname = usePathname();
    const active = pathname === href;
    return (
        <Link
            href={href}
            className={`block rounded-lg px-3 py-2 transition ${
                active ? "bg-black text-white" : "hover:bg-neutral-100"
            }`}
        >
            {label}
        </Link>
    );
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const { data: me } = useQuery({ queryKey: ["me"], queryFn: getMe });

    return (
        <div className="max-w-6xl mx-auto grid md:grid-cols-[240px_1fr] gap-6 p-6">
            <aside className="bg-white border rounded-2xl p-4 h-max">
                <div className="mb-4">
                    <div className="text-sm text-neutral-500">Вы вошли как</div>
                    <div className="font-semibold">{me?.name || me?.email || "—"}</div>
                    <div className="text-xs text-neutral-500 mt-1">Роль: {me?.role || "—"}</div>
                </div>

                {/* Общие пункты */}
                <nav className="space-y-1">
                    <NavItem href="/dashboard" label="Обзор" />
                    <NavItem href="/dashboard/profile" label="Профиль" />
                    {/* Для клиента */}
                    {me?.role === "CLIENT" && <NavItem href="/dashboard/projects" label="Мои проекты" />}
                    {/* Заглушки для других ролей */}
                    {me?.role === "CONTRACTOR" && (
                        <>
                            <NavItem href="/dashboard/projects" label="Лента проектов (скоро)" />
                            <NavItem href="/dashboard/billing" label="Подписка (скоро)" />
                        </>
                    )}
                    {me?.role === "ADMIN" && (
                        <>
                            <NavItem href="/dashboard/admin/users" label="Пользователи (скоро)" />
                            <NavItem href="/dashboard/admin/moderation" label="Модерация (скоро)" />
                        </>
                    )}
                </nav>
            </aside>

            <section>{children}</section>
        </div>
    );
}
