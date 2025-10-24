// app/(dashboard)/projects/[id]/edit/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getProject,
  updateProject,
  listProjectAttachments,
  uploadProjectAttachment,
  deleteProjectAttachment,
  setProjectCover,
  type Project,
  type ProjectAttachment,
} from "@/lib/projects";
import { fetchCategories, type Category } from "@/lib/categories";
import { fetchCities, type City } from "@/lib/cities";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_IMAGE_MB = 20;
const makePublicUrl = (u?: string | null) =>
  !u ? "" : /^https?:\/\//i.test(u) ? u : `${process.env.NEXT_PUBLIC_API_BASE_URL || ""}${u.startsWith("/") ? "" : "/"}${u}`;

type NewFile = { file: File; url: string; tmp: string };

const PROPERTY_TYPES = [
  { value: "APARTMENT", label: "Квартира" },
  { value: "HOUSE", label: "Дом" },
  { value: "OFFICE", label: "Офис" },
  { value: "RETAIL", label: "Ритейл" },
  { value: "WAREHOUSE", label: "Склад" },
  { value: "OTHER", label: "Другое" },
] as const;

export default function ProjectEditPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const { data: project } = useQuery<Project>({
    queryKey: ["project", id],
    queryFn: () => getProject(id),
  });

  const { data: allCats = [] } = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const { data: allCities = [] } = useQuery<City[]>({
    queryKey: ["cities"],
    queryFn: () => fetchCities({ take: 100 }),
  });

  const { data: shots = [] } = useQuery<ProjectAttachment[]>({
    queryKey: ["project", id, "attachments"],
    queryFn: () => listProjectAttachments(id),
  });

  /* ===== локальная форма ===== */
  const [title, setTitle] = useState("");
  const [cityId, setCityId] = useState<string>("");
  const [description, setDescription] = useState("");

  const [propertyType, setPropertyType] =
    useState<undefined | (typeof PROPERTY_TYPES)[number]["value"]>(undefined);
  const [area, setArea] = useState<string>("");
  const [budgetEstimated, setBudgetEstimated] = useState<string>("");

  const initialCatIds = useMemo(
    () =>
      (project as any)?.categoryIds ??
      (project as any)?.categories?.map((c: any) => String(c.id)) ??
      [],
    [project]
  );
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  useEffect(() => {
    if (project) {
      setTitle(project.title ?? "");
      setCityId(((project as any)?.cityId ?? "") as string);
      setDescription(project.description ?? "");
      setCategoryIds(initialCatIds);
      setPropertyType((project as any)?.propertyType ?? undefined);
      setArea((project as any)?.area != null ? String((project as any).area) : "");
      setBudgetEstimated(
        (project as any)?.budgetEstimated != null
          ? String((project as any).budgetEstimated)
          : ""
      );
    }
  }, [project]); // eslint-disable-line

  const toggleCat = (id: string) =>
    setCategoryIds((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  // файлы и обложка
  const [newFiles, setNewFiles] = useState<NewFile[]>([]);
  useEffect(() => () => newFiles.forEach((n) => URL.revokeObjectURL(n.url)), [newFiles]);
  const onPick = (files: FileList | null) => {
    if (!files?.length) return;
    const start = newFiles.length;
    const add: NewFile[] = [];
    Array.from(files).forEach((f, i) => {
      if (!ACCEPTED.includes(f.type)) return toast.error(`Формат не поддерживается: ${f.name}`);
      if (f.size > MAX_IMAGE_MB * 1024 * 1024) return toast.error(`> ${MAX_IMAGE_MB}MB: ${f.name}`);
      add.push({ file: f, url: URL.createObjectURL(f), tmp: `new:${start + i}` });
    });
    if (add.length) setNewFiles((p) => [...p, ...add]);
  };

  const [toDelete, setToDelete] = useState<Set<string>>(new Set());
  const toggleDelete = (attId: string) =>
    setToDelete((prev) => {
      const s = new Set(prev);
      s.has(attId) ? s.delete(attId) : s.add(attId);
      return s;
    });

  const defaultCover = shots[0]?.id ?? null;
  const [coverKey, setCoverKey] = useState<string | null>(null);
  useEffect(() => {
    if (shots.length && coverKey == null) setCoverKey(defaultCover);
  }, [shots, coverKey, defaultCover]);

  const toNum = (v: string): number | undefined =>
    v.trim() === "" ? undefined : Number(v);

  /* ===== сохранить ===== */
  const saveMut = useMutation({
    mutationFn: async () => {
      const originalCityId = (project as any)?.cityId as string | undefined;
      const nextCityId = cityId.trim();
      const looksLikeId = !nextCityId || /^[A-Za-z0-9_-]{6,}$/.test(nextCityId);

      await updateProject(id, {
        title: title?.trim() || undefined,
        description: description?.trim() || undefined,
        cityId: looksLikeId && nextCityId !== originalCityId ? nextCityId : undefined,
        categoryIds: categoryIds.length ? categoryIds : undefined,
        propertyType: propertyType || undefined,
        area: toNum(area),
        budgetEstimated: toNum(budgetEstimated),
      });

      // новые файлы
      const map = new Map<string, string>();
      for (const n of newFiles) {
        const a = await uploadProjectAttachment(id, n.file);
        map.set(n.tmp, a.id);
      }

      // удаление помеченных
      for (const delId of toDelete) {
        await deleteProjectAttachment(id, delId);
      }

      // обложка
      if (coverKey) {
        let realId = coverKey;
        if (coverKey.startsWith("new:")) realId = map.get(coverKey) || "";
        if (realId && !toDelete.has(realId)) await setProjectCover(id, realId);
      }
    },
    onSuccess: async () => {
      toast.success("Проект сохранён");
      setNewFiles([]);
      setToDelete(new Set());
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["project", id] }),
        qc.invalidateQueries({ queryKey: ["project", id, "attachments"] }),
      ]);
      router.push(`/projects/${id}`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? "Ошибка сохранения"),
  });

  if (!project) return <div className="p-6">Загрузка…</div>;

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Редактирование проекта</h1>
        <Button variant="secondary" onClick={() => router.push(`/projects/${id}`)}>Назад к проекту</Button>
      </header>

      {/* Основные поля */}
      <section className="rounded-2xl border bg-white p-5 space-y-3">
        <Input placeholder="Название проекта" value={title} onChange={(e) => setTitle(e.target.value)} />

        {/* cityId */}
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <div>
            <label className="mb-1 block text-sm text-neutral-600">Город</label>
            <select
              className="h-10 rounded-md border px-3 w-full"
              value={cityId || ""}
              onChange={(e) => setCityId(e.target.value)}
            >
              <option value="">— не менять —</option>
              {allCities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameRu || c.nameEn || c.slug || c.id}
                </option>
              ))}
            </select>
          </div>
          {/* <div>
            <label className="mb-1 block text-sm text-neutral-600">или ID</label>
            <Input placeholder="cityId" value={cityId} onChange={(e) => setCityId(e.target.value)} />
          </div> */}
        </div>

        <Textarea rows={6} placeholder="Описание" value={description} onChange={(e) => setDescription(e.target.value)} />

        {/* Тип / Площадь / Бюджет */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label className="mb-1 block text-sm text-neutral-600">Тип помещения</label>
            <select
              className="w-full h-10 rounded-md border px-3"
              value={propertyType ?? ""}
              onChange={(e) => setPropertyType((e.target.value || undefined) as any)}
            >
              <option value="">— не указано —</option>
              {PROPERTY_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-1">
            <label className="mb-1 block text-sm text-neutral-600">Площадь, м²</label>
            <Input type="number" inputMode="decimal" placeholder="Напр. 45" value={area} onChange={(e) => setArea(e.target.value)} />
          </div>
          <div className="sm:col-span-1">
            <label className="mb-1 block text-sm text-neutral-600">Бюджет, ₸</label>
            <Input type="number" inputMode="numeric" placeholder="Напр. 900000" value={budgetEstimated} onChange={(e) => setBudgetEstimated(e.target.value)} />
          </div>
        </div>
      </section>

      {/* Категории */}
      <section className="rounded-2xl border bg-white p-5 space-y-3">
        <h2 className="font-medium">Категории</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {allCats.map((c) => {
            const label = c.name ?? (c as any).title ?? (c as any).nameRu ?? (c as any).slug ?? c.id;
            const active = categoryIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleCat(c.id)}
                className={`px-3 py-2 rounded-xl border ${active ? "bg-black text-white" : "bg-white"}`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Фото/галерея */}
      <section className="rounded-2xl border bg-white p-5 space-y-4" id="gallery">
        <div className="flex items-start justify-between gap-4">
          <h2 className="font-medium">Фотографии</h2>
          <label className="inline-flex items-center px-3 h-10 rounded-md border cursor-pointer">
            <input type="file" accept={ACCEPTED.join(",")} multiple className="hidden" onChange={(e) => onPick(e.target.files)} />
            Добавить фото
          </label>
        </div>

        {!!newFiles.length && (
          <>
            <div className="text-sm font-medium">Новые (загрузятся при сохранении):</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {newFiles.map((n) => (
                <figure key={n.tmp} className="relative border rounded-lg overflow-hidden">
                  <img src={n.url} className="h-40 w-full object-cover" alt="" />
                  <label className="absolute top-2 left-2 bg-white/80 rounded px-2 py-1 text-xs inline-flex items-center gap-1">
                    <input type="radio" name="cover" checked={coverKey === n.tmp} onChange={() => setCoverKey(n.tmp)} /> Обложка
                  </label>
                  <button type="button" className="absolute top-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded" onClick={() => setNewFiles((p) => p.filter((x) => x.tmp !== n.tmp))}>Убрать</button>
                </figure>
              ))}
            </div>
          </>
        )}

        <div>
          <div className="text-sm font-medium mb-2">Текущие:</div>
          {shots.length ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {shots.map((a) => {
                const marked = toDelete.has(a.id);
                return (
                  <figure key={a.id} className="relative border rounded-lg overflow-hidden">
                    <img src={makePublicUrl(a.url)} alt={a.filename} className="h-40 w-full object-cover" />
                    <label className="absolute top-2 left-2 bg-white/80 rounded px-2 py-1 text-xs inline-flex items-center gap-1">
                      <input type="radio" name="cover" checked={coverKey === a.id} onChange={() => setCoverKey(a.id)} disabled={marked} />
                      Обложка
                    </label>
                    <button
                      type="button"
                      className={`absolute top-2 right-2 text-xs px-2 py-1 rounded ${marked ? "bg-red-600 text-white" : "bg-black/70 text-white"}`}
                      onClick={() => toggleDelete(a.id)}
                    >
                      {marked ? "Отменить" : "Удалить"}
                    </button>
                    {marked && <span className="absolute bottom-2 left-2 bg-red-600 text-white text-xs px-2 py-1 rounded">К удалению</span>}
                  </figure>
                );
              })}
            </div>
          ) : (
            <div className="text-sm text-neutral-500">Пока нет фото.</div>
          )}
        </div>
      </section>

      <div className="flex justify-end">
        <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
          {saveMut.isPending ? "Сохраняем…" : "Сохранить"}
        </Button>
      </div>
    </main>
  );
}
