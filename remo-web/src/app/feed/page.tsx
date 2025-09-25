"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import Link from "next/link";

type Project = {
    id: string; title: string; city?: string;
    createdAt: string; status: string;
};

async function fetchFeed(): Promise<{ data: Project[] }> {
    const { data } = await api.get("/api/v1/projects?limit=20");
    return data;
}

export default function FeedPage() {
    const { data, isLoading, error } = useQuery({ queryKey: ["feed"], queryFn: fetchFeed });

    if (isLoading) return <div className="p-6">Загрузка…</div>;
    if (error) return <div className="p-6">Ошибка загрузки</div>;

    return (
        <main className="p-6 space-y-4">
            <h1 className="text-2xl font-semibold">Открытые проекты</h1>
            <div className="grid gap-3">
                {data?.data?.map((p) => (
                    <Link href={`/projects/${p.id}`} key={p.id} className="bg-white p-4 rounded-xl shadow hover:shadow-md transition">
                        <div className="font-medium">{p.title}</div>
                        <div className="text-sm text-neutral-500">{p.city} · {new Date(p.createdAt).toLocaleString()}</div>
                    </Link>
                ))}
            </div>
        </main>
    );
}
