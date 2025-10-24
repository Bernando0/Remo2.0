// app/projects/new/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  createProject,
  uploadProjectAttachment,
  setProjectCover,
  type Project,
} from "@/lib/projects";
import { fetchCategories, type Category } from "@/lib/categories";
import { fetchCities, type City } from "@/lib/cities";
import { useAuth } from "@/stores/auth";

const MAX_FILES = 10;
const MAX_IMAGE_SIZE_MB = 20;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;

const PROPERTY_TYPES = [
  { value: "APARTMENT", label: "Квартира" },
  { value: "HOUSE", label: "Дом" },
  { value: "OFFICE", label: "Офис" },
  { value: "RETAIL", label: "Ритейл" },
  { value: "WAREHOUSE", label: "Склад" },
  { value: "OTHER", label: "Другое" },
] as const;

const toNumOrUndef = (v: unknown) => {
  if (v === "" || v === null || v === undefined) return undefined;
  if (typeof v === "number" && !Number.isNaN(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) return Number(v);
  return undefined;
};

const schema = z.object({
  title: z.string().min(5, "Минимум 5 символов"),
  description: z.string().min(20, "Минимум 20 символов"),
  cityId: z.string().min(1, "Выберите город"),
  categoryIds: z.array(z.string()).min(1, "Выберите хотя бы одну категорию"),
  propertyType: z.enum(["APARTMENT","HOUSE","OFFICE","RETAIL","WAREHOUSE","OTHER"] as const).optional().nullable(),
  area: z.preprocess(toNumOrUndef, z.number().positive("> 0").optional()),
  budgetEstimated: z.preprocess(toNumOrUndef, z.number().nonnegative("≥ 0").optional()),
});
type FormData = z.infer<typeof schema>;

type PickedFile = { file: File; url: string; progress: number; error?: string };

export default function NewProjectOneStep() {
  const router = useRouter();
  const { me, loading } = useAuth();
  const [cats, setCats] = useState<Category[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [picked, setPicked] = useState<PickedFile[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const { register, handleSubmit, setValue, watch } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      categoryIds: [],
      propertyType: null,
      area: undefined,
      budgetEstimated: undefined,
      cityId: "",
    },
  });

  useEffect(() => {
    fetchCategories().then(setCats).catch(() => setCats([]));
    fetchCities().then(setCities).catch(() => setCities([]));
  }, []);

  useEffect(() => {
    if (!loading && !me) router.replace("/login");
  }, [loading, me, router]);

  useEffect(() => () => picked.forEach((p) => URL.revokeObjectURL(p.url)), [picked]);

  const selected = watch("categoryIds") || [];
  const toggleCat = (id: string) => {
    const s = new Set(selected);
    s.has(id) ? s.delete(id) : s.add(id);
    setValue("categoryIds", Array.from(s));
  };

  const onInvalid = (errs: FieldErrors<FormData>) => {
    const first = Object.values(errs)[0];
    const msg =
      (Array.isArray(first) ? (first[0] as any)?.message : (first as any)?.message) ||
      "Проверьте обязательные поля";
    toast.error(msg);
  };

  const onFiles = (files: FileList | null) => {
    if (!files || !files.length) return;
    const toAdd: PickedFile[] = [];
    for (const f of Array.from(files)) {
      if (!ACCEPTED.includes(f.type as typeof ACCEPTED[number])) {
        toast.error(`Неподдерживаемый формат: ${f.name}`);
        continue;
      }
      if (f.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
        toast.error(`Слишком большой файл (> ${MAX_IMAGE_SIZE_MB}MB): ${f.name}`);
        continue;
      }
      toAdd.push({ file: f, url: URL.createObjectURL(f), progress: 0 });
    }
    setPicked((prev) => {
      const total = prev.length + toAdd.length;
      if (total > MAX_FILES) {
        toast.error(`Максимум ${MAX_FILES} фото. Лишние не добавлены.`);
        return [...prev, ...toAdd].slice(0, MAX_FILES);
      }
      return [...prev, ...toAdd];
    });
  };

  const removeFile = (idx: number) => {
    setPicked((prev) => {
      const cp = [...prev];
      URL.revokeObjectURL(cp[idx].url);
      cp.splice(idx, 1);
      return cp;
    });
  };

  const hasImages = useMemo(() => picked.length > 0, [picked.length]);

  const createProjectThenUpload = async (data: FormData) => {
    if (!me) {
      toast.error("Войдите, чтобы создавать проекты");
      return;
    }
    setSubmitting(true);
    try {
      const looksLikeId = /^[A-Za-z0-9_-]{6,}$/.test(data.cityId);
      if (!looksLikeId) {
        toast.error("cityId должен быть валидным ID города");
        setSubmitting(false);
        return;
      }

      const project: Project = await createProject({
        title: data.title,
        description: data.description,
        cityId: data.cityId,
        clientId: me.id,
        categoryIds: data.categoryIds,
        propertyType: (data.propertyType ?? undefined) as any,
        area: data.area ?? undefined,
        budgetEstimated: data.budgetEstimated ?? undefined,
      });

      let firstAttachmentId: string | null = null;
      for (let i = 0; i < picked.length; i++) {
        const pf = picked[i];
        try {
          const attachment = await uploadProjectAttachment(project.id, pf.file, i + 1);
          if (i === 0) firstAttachmentId = attachment.id;
          setPicked((prev) => {
            const cp = [...prev];
            cp[i] = { ...cp[i], progress: 100, error: undefined };
            return cp;
          });
        } catch (e: any) {
          const msg = e?.response?.data?.message ?? "Не удалось загрузить файл";
          setPicked((prev) => {
            const cp = [...prev];
            cp[i] = { ...cp[i], error: msg };
            return cp;
          });
          toast.error(`${pf.file.name}: ${msg}`);
        }
      }

      if (firstAttachmentId) {
        try { await setProjectCover(project.id, firstAttachmentId); } catch {}
      }

      toast.success("Проект создан");
      router.replace(`/projects/${project.id}`);
    } catch (e: any) {
      const msg =
        e?.response?.data?.message ||
        e?.response?.data?.error ||
        e?.message ||
        "Ошибка создания проекта";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return null;

  return (
    <main className="mx-auto max-w-2xl p-6 space-y-5">
      <h1 className="text-2xl font-semibold">Новый проект</h1>

      <form onSubmit={handleSubmit(createProjectThenUpload, onInvalid)} className="space-y-4">
        <Input placeholder="Заголовок" {...register("title")} />
        <Textarea rows={5} placeholder="Опишите задачи и ожидания" {...register("description")} />

        {/* Город (cityId) */}
        <section className="rounded-xl border p-4 bg-white">
          <label className="mb-1 block text-sm text-neutral-600">Город</label>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <select
              className="h-10 rounded-md border px-3"
              onChange={(e) => setValue("cityId", e.target.value)}
              defaultValue=""
            >
              <option value="" disabled>Выберите город...</option>
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameRu || c.nameEn || c.slug || c.id}
                </option>
              ))}
            </select>
            {/* Отладочный/ручной ввод ID */}
            {/* <Input placeholder="или введите cityId" {...register("cityId")} /> */}
          </div>
          <p className="text-xs text-neutral-500 mt-2">В выпадающем списке — справочник городов. При необходимости можно ввести ID вручную.</p>
        </section>

        {/* Тип / Площадь / Бюджет */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label className="mb-1 block text-sm text-neutral-600">Тип помещения</label>
            <select className="w-full h-10 rounded-md border px-3" {...register("propertyType")} defaultValue="">
              <option value="">— не указано —</option>
              {PROPERTY_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-1">
            <label className="mb-1 block text-sm text-neutral-600">Площадь, м²</label>
            <Input type="number" inputMode="decimal" placeholder="Напр. 50" {...register("area", { valueAsNumber: true })} />
          </div>
          <div className="sm:col-span-1">
            <label className="mb-1 block text-sm text-neutral-600">Бюджет, ₸</label>
            <Input type="number" inputMode="numeric" placeholder="Напр. 1000000" {...register("budgetEstimated", { valueAsNumber: true })} />
          </div>
        </div>

        {/* Категории */}
        <section className="rounded-xl border p-4 bg-white">
          <h2 className="font-medium mb-2">Категории</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {cats.map((c) => {
              const isSel = (watch("categoryIds") || []).includes(c.id);
              const label = c.name ?? (c as any).title ?? (c as any).nameRu ?? (c as any).slug ?? c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    const cur = new Set(watch("categoryIds") || []);
                    cur.has(c.id) ? cur.delete(c.id) : cur.add(c.id);
                    setValue("categoryIds", Array.from(cur));
                  }}
                  className={`px-3 py-2 rounded-xl border transition ${isSel ? "bg-black text-white" : "bg-white"}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {!watch("categoryIds")?.length && (
            <p className="text-xs text-neutral-500 mt-2">Выберите хотя бы одну категорию</p>
          )}
        </section>

        {/* Файлы */}
        <section className="border rounded-xl p-4 bg-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-medium">Фото/референсы</h2>
              <p className="text-sm text-neutral-500">Поддержка: JPG/PNG/WebP/AVIF. До {MAX_FILES} фото, по {MAX_IMAGE_SIZE_MB} MB каждое.</p>
            </div>
            <label className="inline-flex items-center px-3 h-10 rounded-md border cursor-pointer">
              <input type="file" accept={ACCEPTED.join(",")} multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
              Выбрать файлы
            </label>
          </div>

          {picked.length > 0 && (
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {picked.map((p, idx) => (
                <figure key={idx} className="relative">
                  <img src={p.url} alt={p.file.name} className="h-28 w-full object-cover rounded-lg border" />
                  <Button type="button" variant="secondary" onClick={() => removeFile(idx)} className="absolute top-1 right-1 h-6 px-2 text-xs">✕</Button>
                  {p.progress > 0 && p.progress < 100 && (
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-neutral-200 rounded-b-lg overflow-hidden">
                      <div className="h-full bg-black" style={{ width: `${p.progress}%` }} />
                    </div>
                  )}
                  {p.error && <figcaption className="text-xs text-red-600 mt-1">{p.error}</figcaption>}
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

        <Button disabled={submitting || !me} className="w-full">
          {submitting ? "Создаём…" : "Создать проект"}
        </Button>
      </form>
    </main>
  );
}
