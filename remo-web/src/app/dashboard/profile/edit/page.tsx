// app/(dashboard)/contractor/edit/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getMyContractor, updateMyContractor, listMyPortfolio, uploadPortfolio, deletePortfolio } from "@/lib/contractor";
import { fetchCategories } from "@/lib/categories";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_IMAGE_MB = 20;

export default function EditContractorProfilePage() {
    const qc = useQueryClient();

    const { data: contractor } = useQuery({
        queryKey: ["contractor", "me"],
        queryFn: getMyContractor,
    });

    const { data: categories = [] } = useQuery({
        queryKey: ["categories"],
        queryFn: fetchCategories,
    });

    const { data: portfolio = [] } = useQuery({
        queryKey: ["contractor", "me", "portfolio"],
        queryFn: listMyPortfolio,
    });

    const [fullName, setFullName] = useState("");
    const [city, setCity] = useState("");
    const [description, setDescription] = useState("");
    const [selectedCats, setSelectedCats] = useState<string[]>([]);

    useEffect(() => {
        if (contractor) {
            setFullName(contractor.fullName || "");
            setCity(contractor.city || "");
            setDescription(contractor.description || "");
            setSelectedCats(contractor.categories?.map((c: any) => c.id) ?? []);
        }
    }, [contractor]);

    const updMut = useMutation({
        mutationFn: () => updateMyContractor({ fullName, city, description, categoryIds: selectedCats }),
        onSuccess: () => {
            toast.success("Профиль обновлён");
            qc.invalidateQueries({ queryKey: ["contractor", "me"] });
        },
        onError: (e: any) => toast.error(e?.response?.data?.message ?? "Ошибка"),
    });

    const uploadMut = useMutation({
        mutationFn: (file: File) => uploadPortfolio(file),
        onSuccess: () => {
            toast.success("Фото загружено");
            qc.invalidateQueries({ queryKey: ["contractor", "me", "portfolio"] });
        },
        onError: (e: any) => toast.error(e?.response?.data?.message ?? "Ошибка"),
    });

    const delMut = useMutation({
        mutationFn: (id: string) => deletePortfolio(id),
        onSuccess: () => {
            toast.success("Фото удалено");
            qc.invalidateQueries({ queryKey: ["contractor", "me", "portfolio"] });
        },
    });

    const toggleCat = (id: string) => {
        setSelectedCats((prev) =>
            prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
        );
    };

    const onPickFiles = (files: FileList | null) => {
        if (!files) return;
        const f = files[0];
        if (!ACCEPTED.includes(f.type)) {
            toast.error("Формат не поддерживается");
            return;
        }
        if (f.size > MAX_IMAGE_MB * 1024 * 1024) {
            toast.error("Слишком большой файл");
            return;
        }
        uploadMut.mutate(f);
    };

    if (!contractor) return <div className="p-6">Загрузка…</div>;

    return (
        <main className="p-6 space-y-8 max-w-3xl mx-auto">
            <h1 className="text-2xl font-semibold">Редактировать профиль исполнителя</h1>

            <section className="rounded-2xl border bg-white p-5 space-y-4">
                <label className="block">
                    <div className="text-sm mb-1">Название команды / ФИО</div>
                    <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
                </label>
                <label className="block">
                    <div className="text-sm mb-1">Город</div>
                    <Input value={city} onChange={(e) => setCity(e.target.value)} />
                </label>
                <label className="block">
                    <div className="text-sm mb-1">Описание</div>
                    <Textarea
                        rows={5}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                    />
                </label>

                <div>
                    <div className="text-sm mb-2">Категории работ</div>
                    <div className="flex flex-wrap gap-2">
                        {categories.map((c) => (
                            <button
                                key={c.id}
                                type="button"
                                onClick={() => toggleCat(c.id)}
                                className={`px-3 py-1 rounded-full text-sm border ${
                                    selectedCats.includes(c.id)
                                        ? "bg-black text-white border-black"
                                        : "bg-white"
                                }`}
                            >
                                {c.name}
                            </button>
                        ))}
                    </div>
                </div>

                <Button onClick={() => updMut.mutate()} disabled={updMut.isPending}>
                    {updMut.isPending ? "Сохраняем…" : "Сохранить"}
                </Button>
            </section>

            {/* Фото */}
            <section className="rounded-2xl border bg-white p-5 space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="font-medium">Фотографии</h2>
                    <label className="px-3 py-2 bg-neutral-100 border rounded cursor-pointer">
                        <input type="file" hidden accept={ACCEPTED.join(",")} onChange={(e) => onPickFiles(e.target.files)} />
                        {uploadMut.isPending ? "Загрузка…" : "Добавить фото"}
                    </label>
                </div>

                {portfolio.length ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {portfolio.map((p: any) => (
                            <figure key={p.id} className="relative">
                                <img
                                    src={p.url}
                                    alt=""
                                    className="h-40 w-full object-cover rounded-lg border"
                                />
                                <Button
                                    size="sm"
                                    variant="destructive"
                                    className="absolute top-2 right-2 h-7 text-xs"
                                    onClick={() => delMut.mutate(p.id)}
                                >
                                    Удалить
                                </Button>
                            </figure>
                        ))}
                    </div>
                ) : (
                    <div className="text-sm text-neutral-500">Фото пока нет</div>
                )}
            </section>
        </main>
    );
}
