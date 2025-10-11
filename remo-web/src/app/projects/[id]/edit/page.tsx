// app/projects/[id]/edit/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
    getProject,
    updateProject,
    listAttachments,
    presign,
    registerAttachment,
    deleteAttachment,
    setCoverAttachment,
} from "@/lib/projects";
import { fetchCategories, type Category } from "@/lib/categories";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_IMAGE_MB = 20;
const MAX_FILES_AT_ONCE = 10;

const schema = z
    .object({
        title: z.string().min(5, "Минимум 5 символов"),
        description: z.string().min(20, "Минимум 20 символов"),
        city: z.string().min(2, "Укажите город"),
        placeType: z.enum(["apartment", "office", "shop", "house", "other"]),
        areaM2: z.coerce.number().int().positive().optional().nullable(),
        budgetMin: z.coerce.number().int().nonnegative().optional().nullable(),
        budgetMax: z.coerce.number().int().optional().nullable(),
        categories: z.array(z.string()).min(1, "Выберите хотя бы одну категорию"),
    })
    .refine(
        (d) => !d.budgetMin || !d.budgetMax || d.budgetMax >= d.budgetMin,
        { path: ["budgetMax"], message: "«До» должно быть ≥ «От»" },
    );

type FormData = z.infer<typeof schema>;
type Attachment = {
    id: string;
    url: string;
    caption?: string | null;
    isCover: boolean;
    mime?: string;
    sizeBytes?: number | null;
};

export default function EditProjectPage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const qc = useQueryClient();

    // --- data
    const { data: project, isLoading } = useQuery({
        queryKey: ["project", id],
        queryFn: () => getProject(id),
    });
    const { data: categories = [] } = useQuery<Category[]>({
        queryKey: ["categories"],
        queryFn: fetchCategories,
    });
    const {
        data: attachments = [],
        isLoading: loadingAtt,
    } = useQuery<Attachment[]>({
        queryKey: ["attachments", id],
        queryFn: () => listAttachments(id),
    });

    const {
        register,
        handleSubmit,
        reset,
        setValue,
        watch,
        formState: { isDirty, isSubmitting, errors },
    } = useForm<FormData>({
        resolver: zodResolver(schema),
        defaultValues: { placeType: "apartment", categories: [] },
    });

    // --- fill form
    useEffect(() => {
        if (!project) return;
        reset({
            title: project.title ?? "",
            description: project.description ?? "",
            city: project.city ?? "",
            placeType: project.placeType ?? "apartment",
            areaM2: project.areaM2 ?? null,
            budgetMin: project.budgetMin ?? null,
            budgetMax: project.budgetMax ?? null,
            categories: project.categories?.map((c: any) => c.id) ?? [],
        });
    }, [project, reset]);

    // ---------- STAGED CHANGES (для фото) ----------
    // текущее "реальное" coverId (из БД)
    const realCoverId = useMemo(
        () => attachments.find((a) => a.isCover)?.id || null,
        [attachments],
    );
    // отложенное новое coverId (по умолчанию = текущее из БД)
    const [pendingCoverId, setPendingCoverId] = useState<string | null>(null);
    useEffect(() => {
        setPendingCoverId(realCoverId);
    }, [realCoverId]);

    // отложенное удаление: множество id
    const [pendingDeletes, setPendingDeletes] = useState<Set<string>>(new Set());
    useEffect(() => {
        // очищаем очередь, если реестр вложений обновился (например, после загрузки)
        setPendingDeletes((prev) => new Set([...prev].filter((id) => attachments.some((a) => a.id === id))));
    }, [attachments]);

    const isMarkedForDelete = (attId: string) => pendingDeletes.has(attId);

    const toggleDelete = (attId: string) => {
        setPendingDeletes((prev) => {
            const next = new Set(prev);
            if (next.has(attId)) next.delete(attId);
            else {
                next.add(attId);
                // если удаляем текущую выбранную обложку — сбросим обложку
                if (pendingCoverId === attId) {
                    setPendingCoverId(null);
                }
            }
            return next;
        });
    };

    const chooseCover = (attId: string) => {
        if (isMarkedForDelete(attId)) return;
        // просто меняем pendingCoverId на выбранное
        setPendingCoverId(attId);
    };


    // ---------- mutations ----------
    const saveMut = useMutation({
        mutationFn: async (data: FormData) => {
            // подтверждение перед сохранением
            const ok = window.confirm("Сохранить изменения? Это применит изменения фотографий и данных проекта.");
            if (!ok) return Promise.reject(new Error("CANCELLED"));

            // 1) сохранить основные поля проекта
            const saved = await updateProject(id, data);

            // 2) применить отложенные операции с вложениями
            // 2.1 обложка
            if (pendingCoverId && pendingCoverId !== realCoverId) {
                await setCoverAttachment(id, pendingCoverId, true);
            }
            // если реальная обложка есть, а pendingCoverId = null -> не трогаем (разрешим отсутствие обложки, если надо — можно снять на бэке отдельной ручкой)

            // 2.2 удаления (пачкой последовательных вызовов)
            for (const attId of pendingDeletes) {
                await deleteAttachment(id, attId);
            }

            // invalidate
            await qc.invalidateQueries({ queryKey: ["attachments", id] });
            await qc.invalidateQueries({ queryKey: ["project", id] });

            return saved;
        },
        onSuccess: () => {
            toast.success("Изменения сохранены");
            router.push(`/projects/${id}`);
        },
        onError: (e: any) => {
            if (String(e?.message) === "CANCELLED") return;
            toast.error(e?.response?.data?.message || e?.message || "Не удалось сохранить");
        },
    });

    // загрузка новых фото — моментальная (оставляем так для превью и простоты)
    const [uploading, setUploading] = useState(false);
    const onPickFiles = async (files: FileList | null) => {
        if (!files?.length) return;
        const list = Array.from(files).slice(0, MAX_FILES_AT_ONCE);
        for (const f of list) {
            if (!ACCEPTED.includes(f.type)) {
                toast.error(`Формат не поддерживается: ${f.name}`);
                continue;
            }
            if (f.size > MAX_IMAGE_MB * 1024 * 1024) {
                toast.error(`Слишком большой файл (> ${MAX_IMAGE_MB}MB): ${f.name}`);
                continue;
            }
            try {
                setUploading(true);
                const p = await presign(id, f.type, f.size);
                await fetch(p.uploadUrl, { method: "PUT", headers: p.headers, body: f });
                await registerAttachment(id, {
                    objectKey: p.objectKey,
                    url: p.url,
                    mime: f.type,
                    sizeBytes: f.size,
                    caption: f.name,
                    // если до этого не было обложки ни реально, ни в pending — первую загрузку можно сделать обложкой
                    isCover: !(pendingCoverId || realCoverId),
                });
                // обновим данные
                await qc.invalidateQueries({ queryKey: ["attachments", id] });
                toast.success(`Загружено: ${f.name}`);
            } catch (e: any) {
                toast.error(e?.response?.data?.message ?? e?.message ?? `Ошибка загрузки: ${f.name}`);
            } finally {
                setUploading(false);
            }
        }
    };

    if (isLoading) return <div className="p-6">Загрузка…</div>;

    const selected = new Set(watch("categories") || []);
    const toggleCat = (catId: string) => {
        const next = new Set(selected);
        next.has(catId) ? next.delete(catId) : next.add(catId);
        setValue("categories", Array.from(next), { shouldDirty: true });
    };

    // удобные помощники для карточек
    const isCoverLocal = (att: Attachment) => pendingCoverId === att.id;
    const willBeDeleted = (att: Attachment) => pendingDeletes.has(att.id);

    return (
        <main className="p-6 max-w-3xl mx-auto space-y-5">
            <div className="flex items-center justify-between gap-4">
                <h1 className="text-2xl font-semibold">Редактировать проект</h1>
                <div className="text-sm text-neutral-500">
                    ID: <code>{id}</code>
                </div>
            </div>

            <form
                onSubmit={handleSubmit((d) => saveMut.mutate(d))}
                className="space-y-5 bg-white rounded-2xl border p-5"
            >
                <div className="space-y-2">
                    <label className="text-sm font-medium">Заголовок</label>
                    <Input placeholder="Напр. Ремонт кухни 15м²" {...register("title")} />
                    {errors.title && (
                        <p className="text-sm text-red-600">{errors.title.message}</p>
                    )}
                </div>

                <div className="space-y-2">
                    <label className="text-sm font-medium">Описание</label>
                    <Textarea
                        rows={6}
                        placeholder="Кратко опишите задачи и ожидания…"
                        {...register("description")}
                    />
                    {errors.description && (
                        <p className="text-sm text-red-600">{errors.description.message}</p>
                    )}
                </div>

                <div className="grid sm:grid-cols-4 gap-3">
                    <div className="space-y-2 sm:col-span-2">
                        <label className="text-sm font-medium">Город</label>
                        <Input placeholder="Almaty" {...register("city")} />
                        {errors.city && (
                            <p className="text-sm text-red-600">{errors.city.message}</p>
                        )}
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium">Тип помещения</label>
                        <select
                            className="h-10 rounded-md border px-3 w-full bg-white"
                            {...register("placeType")}
                        >
                            <option value="apartment">Квартира</option>
                            <option value="house">Дом</option>
                            <option value="office">Офис</option>
                            <option value="shop">Коммерция</option>
                            <option value="other">Другое</option>
                        </select>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium">Площадь (м²)</label>
                        <Input type="number" inputMode="numeric" {...register("areaM2")} />
                    </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-3">
                    <div className="space-y-2">
                        <label className="text-sm font-medium">Бюджет от</label>
                        <Input type="number" inputMode="numeric" {...register("budgetMin")} />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                        <label className="text-sm font-medium">Бюджет до</label>
                        <Input type="number" inputMode="numeric" {...register("budgetMax")} />
                        {errors.budgetMax && (
                            <p className="text-sm text-red-600">{errors.budgetMax.message}</p>
                        )}
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-sm font-medium">Категории</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {categories.map((c) => {
                            const active = selected.has(c.id);
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => toggleCat(c.id)}
                                    className={`px-3 py-2 rounded-xl border transition text-sm ${
                                        active ? "bg-black text-white border-black" : "bg-white"
                                    }`}
                                >
                                    {c.name}
                                </button>
                            );
                        })}
                    </div>
                    {errors.categories && (
                        <p className="text-sm text-red-600">{errors.categories.message}</p>
                    )}
                </div>

                {/* ======= Фото ======= */}
                <section className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                        <h2 className="font-medium">Фотографии</h2>
                        <label className="inline-flex items-center px-3 h-10 rounded-md border cursor-pointer text-sm bg-neutral-50 hover:bg-neutral-100">
                            <input
                                type="file"
                                multiple
                                accept={ACCEPTED.join(",")}
                                className="hidden"
                                onChange={(e) => onPickFiles(e.target.files)}
                            />
                            {uploading ? "Загружаем…" : "Добавить фото"}
                        </label>
                    </div>

                    {loadingAtt ? (
                        <div className="text-sm text-neutral-500">Загрузка фото…</div>
                    ) : attachments.length ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                            {attachments.map((a) => {
                                const cover = isCoverLocal(a);
                                const del = willBeDeleted(a);
                                return (
                                    <figure
                                        key={a.id}
                                        className={`relative rounded-lg border overflow-hidden group ${
                                            del ? "opacity-60 ring-2 ring-red-400" : ""
                                        }`}
                                    >
                                        <img
                                            src={a.url}
                                            alt={a.caption ?? ""}
                                            className="h-40 w-full object-cover"
                                        />

                                        {/* бейджи */}
                                        {cover && (
                                            <span className="absolute top-2 left-2 rounded-md bg-black/70 text-white text-[10px] px-2 py-1">
                        Обложка (локально)
                      </span>
                                        )}
                                        {del && (
                                            <span className="absolute top-2 right-2 rounded-md bg-red-600 text-white text-[10px] px-2 py-1">
                        Будет удалено
                      </span>
                                        )}

                                        {/* затемнение при hover + кнопки */}
                                        <div className="absolute inset-0 hidden group-hover:flex flex-col justify-end p-2 gap-2 bg-gradient-to-t from-black/70 via-black/10 to-transparent">
                                            <div className="flex gap-2">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    className="h-8 text-xs"
                                                    variant={cover ? "secondary" : "default"}
                                                    onClick={(e) => { e.preventDefault(); chooseCover(a.id); }}
                                                    disabled={del}
                                                >
                                                    {cover ? "Выбрана как обложка" : "Сделать обложкой"}
                                                </Button>

                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    className="h-8 text-xs ml-auto"
                                                    variant={del ? "secondary" : "destructive"}
                                                    onClick={(e) => { e.preventDefault(); toggleDelete(a.id); }}
                                                >
                                                    {del ? "Отменить удаление" : "Удалить"}
                                                </Button>
                                            </div>
                                        </div>

                                        <figcaption className="mt-1 p-2 text-xs text-neutral-700 truncate">
                                            {a.caption ?? ""}
                                        </figcaption>
                                    </figure>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="text-sm text-neutral-500">
                            Фото пока нет. Добавьте первые изображения проекта.
                        </div>
                    )}

                    <p className="text-xs text-neutral-500">
                        Обложкой может быть только одно фото. Удаления и выбор обложки применяются при нажатии «Сохранить».
                    </p>
                </section>

                {/* ======= CTA ======= */}
                <div className="flex items-center gap-2 pt-2">
                    <Button type="submit" disabled={isSubmitting || saveMut.isPending}>
                        {isSubmitting || saveMut.isPending ? "Сохраняем…" : "Сохранить"}
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() => router.push(`/projects/${id}`)}
                    >
                        Отмена
                    </Button>
                    {(isDirty || pendingDeletes.size > 0 || pendingCoverId !== realCoverId) && (
                        <span className="text-xs text-amber-600">
              Есть несохранённые изменения
            </span>
                    )}
                </div>
            </form>
        </main>
    );
}
