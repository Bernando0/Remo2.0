"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { fetchCategories, type Category } from "@/lib/categories";
import { api } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const MAX_FILES = 10;
const MAX_IMAGE_SIZE_MB = 20;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif"];

const schema = z.object({
    title: z.string().min(5, "Минимум 5 символов"),
    description: z.string().min(20, "Минимум 20 символов"),
    categories: z.array(z.string()).min(1, "Выберите хотя бы одну категорию"),
    placeType: z.enum(["apartment", "office", "shop", "house", "other"]),
    areaM2: z.coerce.number().int().positive().optional(),
    budgetMin: z.coerce.number().int().nonnegative().optional(),
    budgetMax: z.coerce.number().int().optional(),
    city: z.string().min(2, "Укажите город"),
});
type FormData = z.infer<typeof schema>;

type PickedFile = {
    file: File;
    url: string; // preview
    progress: number; // 0..100
    error?: string;
};

export default function NewProjectOneStep() {
    const [cats, setCats] = useState<Category[]>([]);
    const [picked, setPicked] = useState<PickedFile[]>([]);
    const [submitting, setSubmitting] = useState(false);

    const { register, handleSubmit, setValue, watch } = useForm<FormData>({
        resolver: zodResolver(schema),
        defaultValues: { placeType: "apartment" },
    });

    useEffect(() => { fetchCategories().then(setCats); }, []);
    useEffect(() => () => picked.forEach(p => URL.revokeObjectURL(p.url)), [picked]);

    const selectedCats = watch("categories") || [];
    const toggleCat = (id: string) => {
        const s = new Set(selectedCats);
        s.has(id) ? s.delete(id) : s.add(id);
        setValue("categories", Array.from(s));
    };

    const onInvalid = (errs: FieldErrors<FormData>) => {
        // возьмём первое сообщение об ошибке
        const first = Object.values(errs)[0];
        const msg =
            (Array.isArray(first) ? first[0]?.message : (first as any)?.message) ||
            "Проверьте обязательные поля";
        toast.error(msg);
    };

    const onFiles = (files: FileList | null) => {
        if (!files || !files.length) return;
        const toAdd: PickedFile[] = [];
        for (const f of Array.from(files)) {
            if (!ACCEPTED.includes(f.type)) {
                toast.error(`Неподдерживаемый формат: ${f.name}`);
                continue;
            }
            if (f.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
                toast.error(`Слишком большой файл (> ${MAX_IMAGE_SIZE_MB}MB): ${f.name}`);
                continue;
            }
            toAdd.push({ file: f, url: URL.createObjectURL(f), progress: 0 });
        }
        setPicked(prev => {
            const total = prev.length + toAdd.length;
            if (total > MAX_FILES) {
                toast.error(`Максимум ${MAX_FILES} фото. Лишние не добавлены.`);
                return [...prev, ...toAdd].slice(0, MAX_FILES);
            }
            return [...prev, ...toAdd];
        });
    };

    const removeFile = (idx: number) => {
        setPicked(prev => {
            const cp = [...prev];
            URL.revokeObjectURL(cp[idx].url);
            cp.splice(idx, 1);
            return cp;
        });
    };

    const hasImages = useMemo(() => picked.length > 0, [picked.length]);

    const createProjectThenUpload = async (data: FormData) => {
        setSubmitting(true);
        try {
            // 1) создаём проект
            const { data: project } = await api.post("/api/v1/projects", data);

            // 2) загружаем фото последовательно (или параллельно с ограничением)
            for (let i = 0; i < picked.length; i++) {
                const pf = picked[i];
                try {
                    // 2.1 presign
                    const presignRes = await api.post("/api/v1/uploads/presign", {
                        projectId: project.id,
                        mime: pf.file.type,
                        sizeBytes: pf.file.size,
                    });
                    const { uploadUrl, headers, objectKey, url } = presignRes.data as {
                        uploadUrl: string; headers: Record<string, string>; objectKey: string; url: string;
                    };

                    // 2.2 PUT на S3/MinIO
                    await fetch(uploadUrl, {
                        method: "PUT",
                        headers,
                        body: pf.file,
                    });

                    // 2.3 регистрируем вложение
                    await api.post(`/api/v1/projects/${project.id}/attachments`, {
                        objectKey,
                        url,
                        mime: pf.file.type,
                        sizeBytes: pf.file.size,
                        caption: pf.file.name,
                        isCover: i === 0,      // первая картинка — обложка
                        sortOrder: i + 1,      // порядок
                    });

                    setPicked(prev => {
                        const cp = [...prev];
                        cp[i] = { ...cp[i], progress: 100, error: undefined };
                        return cp;
                    });
                } catch (e: any) {
                    const msg = e?.response?.data?.message ?? "Не удалось загрузить файл";
                    setPicked(prev => {
                        const cp = [...prev];
                        cp[i] = { ...cp[i], error: msg };
                        return cp;
                    });
                    // продолжаем остальные файлы, но сообщаем
                    toast.error(`${pf.file.name}: ${msg}`);
                }
            }

            toast.success("Проект создан");
            location.href = `/projects/${project.id}`;
        } catch (e: any) {
            toast.error(e?.response?.data?.message ?? "Ошибка создания проекта");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <main className="mx-auto max-w-2xl p-6 space-y-5">
            <h1 className="text-2xl font-semibold">Новый проект</h1>

            <form onSubmit={handleSubmit(createProjectThenUpload, onInvalid)} className="space-y-4">
                <Input placeholder="Заголовок" {...register("title")} />
                <Textarea rows={5} placeholder="Опишите задачи и ожидания" {...register("description")} />
                <Input placeholder="Город" {...register("city")} />

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {cats.map(c => (
                        <button
                            key={c.id}
                            type="button"
                            onClick={() => toggleCat(c.id)}
                            className={`px-3 py-2 rounded-xl border transition ${selectedCats.includes(c.id) ? "bg-black text-white" : "bg-white"}`}
                        >
                            {c.name}
                        </button>
                    ))}
                </div>

                <div className="grid sm:grid-cols-4 gap-3">
                    <select className="h-10 rounded-md border px-3" {...register("placeType")}>
                        <option value="apartment">Квартира</option>
                        <option value="house">Дом</option>
                        <option value="office">Офис</option>
                        <option value="shop">Коммерция</option>
                        <option value="other">Другое</option>
                    </select>
                    <Input type="number" placeholder="Площадь (м²)" {...register("areaM2")} />
                    <Input type="number" placeholder="Бюджет от" {...register("budgetMin")} />
                    <Input type="number" placeholder="Бюджет до" {...register("budgetMax")} />
                </div>

                {/* Зона выбора фото */}
                <section className="border rounded-xl p-4 bg-white">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <h2 className="font-medium">Фото/референсы</h2>
                            <p className="text-sm text-neutral-500">Поддержка: JPG/PNG/WebP/AVIF. До {MAX_FILES} фото, по {MAX_IMAGE_SIZE_MB} MB каждое.</p>
                        </div>
                        <label className="inline-flex items-center px-3 h-10 rounded-md border cursor-pointer">
                            <input
                                type="file"
                                accept={ACCEPTED.join(",")}
                                multiple
                                className="hidden"
                                onChange={(e) => onFiles(e.target.files)}
                            />
                            Выбрать файлы
                        </label>
                    </div>

                    {/* превью */}
                    {picked.length > 0 && (
                        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {picked.map((p, idx) => (
                                <figure key={idx} className="relative">
                                    <img src={p.url} alt={p.file.name} className="h-28 w-full object-cover rounded-lg border" />
                                    <button
                                        type="button"
                                        onClick={() => removeFile(idx)}
                                        className="absolute top-1 right-1 text-xs px-2 py-1 rounded bg-black/70 text-white"
                                    >
                                        ✕
                                    </button>
                                    {p.progress > 0 && p.progress < 100 && (
                                        <div className="absolute bottom-0 left-0 right-0 h-1 bg-neutral-200 rounded-b-lg overflow-hidden">
                                            <div className="h-full bg-black" style={{ width: `${p.progress}%` }} />
                                        </div>
                                    )}
                                    {p.error && (
                                        <figcaption className="text-xs text-red-600 mt-1">{p.error}</figcaption>
                                    )}
                                </figure>
                            ))}
                        </div>
                    )}

                    {!hasImages && (
                        <div className="mt-3 text-sm text-neutral-500">
                            Фото можно добавить позже, но лучше сразу — это ускорит ответы от исполнителей.
                        </div>
                    )}
                </section>

                <Button disabled={submitting} className="w-full">
                    {submitting ? "Создаём…" : "Создать проект"}
                </Button>
            </form>
        </main>
    );
}
