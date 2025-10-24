// src/app/dashboard/contractor/edit/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useAuth } from "@/stores/auth";
import { uploadMyAvatar, setMyAvatarUrl, updateProfile } from "@/lib/me";
import { fetchCities, type City } from "@/lib/cities";

import {
  getMyContractor,
  updateMyContractor,
  listContractorAttachments,
  uploadContractorAttachment,
  deleteContractorAttachment,
  type Attachment,
  makePublicUrl,
  uploadContractorAvatar,
} from "@/lib/contractor";
import { fetchCategories, type Category } from "@/lib/categories";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_IMAGE_MB = 20;

type NewFile = {
  file: File;
  url: string;        // objectURL для превью
  tempKey: string;    // временный ключ для выбора обложки ('new:0' и т.п.)
};

export default function ContractorEditPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { me } = useAuth();

  // === Города ===
  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["cities"],
    queryFn: fetchCities,
    staleTime: 5 * 60_000,
  });
  const [citySlug, setCitySlug] = useState<string | undefined>(undefined);

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarUrlInput, setAvatarUrlInput] = useState("");

  const avatarMut = useMutation({
    mutationFn: async () => {
      if (avatarFile) {
        await uploadMyAvatar(avatarFile);
      } else if (avatarUrlInput.trim()) {
        await setMyAvatarUrl(avatarUrlInput.trim());
      } else {
        throw new Error("Выберите файл или введите URL изображения");
      }
    },
    onSuccess: () => {
      toast.success("Аватар обновлён");
      setAvatarFile(null);
      setAvatarUrlInput("");
      qc.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e: any) => {
      toast.error(e?.response?.data?.message ?? "Не удалось обновить аватар");
    },
  });

  // роут только для исполнителей
  useEffect(() => {
    if (me && me.role !== "CONTRACTOR") {
      toast.error("Доступно только для исполнителей");
      router.replace("/dashboard/profile");
    }
  }, [me, router]);

  /* ===== Начальные данные ===== */
  const { data: contractor, isLoading: loadingProfile } = useQuery({
    queryKey: ["contractor", "me"],
    queryFn: getMyContractor,
    enabled: !!me && me.role === "CONTRACTOR",
  });

  const { data: allCats = [] } = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const { data: attachments = [], isLoading: loadingAtt } = useQuery<Attachment[]>({
    queryKey: ["contractor", "attachments"],
    queryFn: listContractorAttachments,
    enabled: !!me && me.role === "CONTRACTOR",
  });

  // Инициализация выбранного города из профиля/пользователя
  useEffect(() => {
    const raw: any =
      (me as any)?.city ??
      (contractor as any)?.city ??
      (contractor as any)?.citySlug;

    if (typeof raw === "string") setCitySlug(raw);
    else if (raw && typeof raw === "object")
      setCitySlug(raw.slug ?? raw.name ?? raw.nameRu ?? undefined);
  }, [me, contractor]);

  /* ===== Локальные стейты формы ===== */
  const [companyName, setCompanyName] = useState("");
  const [about, setAbout] = useState("");

  // категории: редактируем локально и отправляем одним PATCH
  const initialCatIds = useMemo(
    () =>
      contractor?.categories?.length
        ? contractor.categories.map((c) => c.id)
        : contractor?.categoryIds ?? [],
    [contractor]
  );
  const [catsSelected, setCatsSelected] = useState<string[]>([]);
  useEffect(() => {
    if (contractor) {
      setCompanyName(contractor.companyName ?? "");
      setAbout(contractor.about ?? "");
      setCatsSelected(initialCatIds);
    }
  }, [contractor]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleCat = (id: string) => {
    setCatsSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Лого: один файл + превью
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  useEffect(() => () => { if (logoPreview) URL.revokeObjectURL(logoPreview); }, [logoPreview]);

  const pickLogo = (file: File | null) => {
    if (!file) {
      setLogoFile(null);
      setLogoPreview(null);
      return;
    }
    if (!ACCEPTED.includes(file.type)) {
      toast.error("Неподдерживаемый формат лого");
      return;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      toast.error(`Лого слишком большое (> ${MAX_IMAGE_MB}MB)`);
      return;
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  // Галерея: новые файлы (покажем превью до загрузки)
  const [newFiles, setNewFiles] = useState<NewFile[]>([]);
  useEffect(() => () => { newFiles.forEach((n) => URL.revokeObjectURL(n.url)); }, [newFiles]);

  const onPickGallery = (files: FileList | null) => {
    if (!files?.length) return;
    const items: NewFile[] = [];
    const start = newFiles.length;
    Array.from(files).forEach((file, idx) => {
      if (!ACCEPTED.includes(file.type)) {
        toast.error(`Неподдерживаемый формат: ${file.name}`);
        return;
      }
      if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
        toast.error(`Слишком большой файл (> ${MAX_IMAGE_MB}MB): ${file.name}`);
        return;
      }
      items.push({
        file,
        url: URL.createObjectURL(file),
        tempKey: `new:${start + idx}`,
      });
    });
    if (items.length) setNewFiles((prev) => [...prev, ...items]);
  };

  // Пометка существующих к удалению
  const [toDelete, setToDelete] = useState<Set<string>>(new Set());
  const toggleDelete = (id: string) => {
    setToDelete((prev) => {
      const cp = new Set(prev);
      if (cp.has(id)) cp.delete(id);
      else cp.add(id);
      return cp;
    });
  };

  // Выбор обложки: может быть существующий id или tempKey нового файла
  // по умолчанию — первая существующая картинка, если есть
  const defaultCoverKey = useMemo(() => attachments[0]?.id ?? null, [attachments]);
  const [coverKey, setCoverKey] = useState<string | null>(null);
  useEffect(() => {
    // проставим дефолт после загрузки вложений
    if (attachments.length && coverKey == null) setCoverKey(defaultCoverKey);
  }, [attachments, coverKey, defaultCoverKey]);

  /* ===== Сохранение (всё батчем) ===== */
  const saveMut = useMutation({
    mutationFn: async () => {
      // 1) Загрузить лого (если выбрано)
      let logoAttachmentId: string | undefined;
      if (logoFile) {
        const a = await uploadContractorAttachment(logoFile);
        logoAttachmentId = a.id;
      }

      // 2) Загрузить новые фото галереи
      const uploadedMap = new Map<string, string>(); // tempKey -> realId
      for (const n of newFiles) {
        const a = await uploadContractorAttachment(n.file);
        uploadedMap.set(n.tempKey, a.id);
      }

      // 3) Удалить отмеченные существующие
      for (const id of toDelete) {
        await deleteContractorAttachment(id);
      }

      // 4) Определить coverAttachmentId
      let coverAttachmentId: string | undefined;
      if (coverKey) {
        if (coverKey.startsWith("new:")) {
          const real = uploadedMap.get(coverKey);
          if (real) coverAttachmentId = real;
        } else {
          // если этот id не помечен к удалению — оставляем
          if (!toDelete.has(coverKey)) coverAttachmentId = coverKey;
        }
      }

      // 5) PATCH профиль одним запросом
      const payload: any = {
        companyName,
        about,
        categoryIds: catsSelected,
      };
      if (logoAttachmentId) payload.logoAttachmentId = logoAttachmentId;
      if (coverAttachmentId) payload.coverAttachmentId = coverAttachmentId;

      await updateMyContractor(payload);

      // 6) Сохраняем город пользователя (slug)
      if (citySlug !== undefined) {
        try {
          await updateProfile({ city: citySlug || "" });
        } catch {}
      }
    },
    onSuccess: async () => {
      toast.success("Профиль сохранён");
      // очистим локальные очереди и обновим данные
      setLogoFile(null);
      setLogoPreview(null);
      setNewFiles([]);
      setToDelete(new Set());
      // coverKey оставим — после инвалидации подхватится текущая
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["contractor", "me"] }),
        qc.invalidateQueries({ queryKey: ["contractor", "attachments"] }),
        qc.invalidateQueries({ queryKey: ["me"] }),
      ]);
      router.push("/dashboard/profile");
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message ?? "Не удалось сохранить профиль"),
  });

  if (loadingProfile) {
    return <div className="p-6">Загрузка…</div>;
  }

  /* ===== Хелпер отрисовки src для существующих вложений ===== */
  const imgSrc = (a: Attachment) => makePublicUrl(a.url) ?? a.url;

  return (
    <main className="mx-auto max-w-3xl p-6 space-y-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Редактирование профиля исполнителя</h1>
        <Button variant="secondary" onClick={() => router.push("/dashboard/profile")}>
          Назад в профиль
        </Button>
      </header>

      {/* ===== Основные поля ===== */}
      <section className="rounded-2xl border bg-white p-5 space-y-3">
        <label className="block">
          <div className="text-sm text-neutral-600 mb-1">Название компании</div>
          <Input
            placeholder="Например, Studio XYZ"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
          />
        </label>
        <label className="block">
          <div className="text-sm text-neutral-600 mb-1">О себе</div>
          <Textarea
            rows={6}
            placeholder="Коротко о вашем опыте, стиле и подходе…"
            value={about}
            onChange={(e) => setAbout(e.target.value)}
          />
        </label>
      </section>

      {/* ===== Город ===== */}
      <section className="rounded-2xl border bg-white p-5 space-y-3">
        <h2 className="font-medium">Город</h2>
        <select
          className="h-10 w-full rounded-xl border bg-white px-3 text-sm"
          value={citySlug ?? ""}
          onChange={(e) => setCitySlug(e.target.value || undefined)}
        >
          <option value="">Не указан</option>
          {cities.map((c) => (
            <option key={c.slug} value={c.slug ?? ""}>
              {(c.nameRu || c.nameEn || c.slug) ?? ""}
            </option>
          ))}
        </select>
        <div className="text-xs text-neutral-500">
          Этот город будет отображаться в карточке исполнителя и использоваться в поиске.
        </div>
      </section>

      {/* ===== Лого ===== */}
      <section className="rounded-2xl border bg-white p-5 space-y-3">
        <h2 className="font-medium">Логотип</h2>

        <div className="flex items-center gap-3">
          <label className="inline-flex items-center px-3 h-10 rounded-md border cursor-pointer">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)}
            />
            Выбрать файл
          </label>

          <Input
            value={avatarUrlInput}
            onChange={(e) => setAvatarUrlInput(e.target.value)}
            placeholder="Вставьте URL картинки…"
            className="max-w-md"
          />

          <Button
            onClick={() => avatarMut.mutate()}
            disabled={avatarMut.isPending || (!avatarFile && !avatarUrlInput.trim())}
          >
            {avatarMut.isPending ? "Сохраняем…" : "Сменить аватар"}
          </Button>

          {(avatarFile || avatarUrlInput) && (
            <span className="text-sm text-neutral-500">
              {avatarFile ? avatarFile.name : "URL задан"}
            </span>
          )}
        </div>

        <div className="text-xs text-neutral-500">
          Поддержка: JPG/PNG/WebP/AVIF. До 20&nbsp;MB.
        </div>
      </section>

      {/* ===== Категории ===== */}
      <section className="rounded-2xl border bg-white p-5 space-y-3">
        <h2 className="font-medium">Категории</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {allCats.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => toggleCat(c.id)}
              className={`px-3 py-2 rounded-xl border transition ${
                catsSelected.includes(c.id) ? "bg-black text-white" : "bg-white"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </section>

      {/* ===== Портфолио ===== */}
      <section className="rounded-2xl border bg-white p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-medium">Портфолио</h2>
            <p className="text-sm text-neutral-500">
              Поддерживаются: JPG/PNG/WebP/AVIF. До {MAX_IMAGE_MB} MB на файл.
            </p>
          </div>
          <label className="inline-flex items-center px-3 h-10 rounded-md border cursor-pointer">
            <input
              type="file"
              accept={ACCEPTED.join(",")}
              className="hidden"
              multiple
              onChange={(e) => onPickGallery(e.target.files)}
            />
            Добавить фото
          </label>
        </div>

        {/* Новые (ещё не загруженные) */}
        {!!newFiles.length && (
          <div>
            <div className="text-sm font-medium mb-2">Новые (будут загружены при сохранении):</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {newFiles.map((n) => (
                <figure key={n.tempKey} className="relative border rounded-lg overflow-hidden">
                  <img src={n.url} className="h-40 w-full object-cover" alt="" />
                  {/* выбор обложки */}
                  <label className="absolute top-2 left-2 bg-white/80 rounded px-2 py-1 text-xs inline-flex items-center gap-1">
                    <input
                      type="radio"
                      name="cover"
                      checked={coverKey === n.tempKey}
                      onChange={() => setCoverKey(n.tempKey)}
                    />
                    Обложка
                  </label>
                  {/* удалить из новых (просто убрать из очереди) */}
                  <button
                    type="button"
                    className="absolute top-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded"
                    onClick={() =>
                      setNewFiles((prev) => prev.filter((x) => x.tempKey !== n.tempKey))
                    }
                  >
                    Убрать
                  </button>
                </figure>
              ))}
            </div>
          </div>
        )}

        {/* Уже загруженные */}
        <div>
          <div className="text-sm font-medium mb-2">Текущие:</div>
          {loadingAtt ? (
            <div className="text-sm text-neutral-500">Загрузка файлов…</div>
          ) : attachments.length ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {attachments.map((a) => {
                const src = imgSrc(a);
                const marked = toDelete.has(a.id);
                const isCover = coverKey === a.id;
                return (
                  <figure key={a.id} className="relative group border rounded-lg overflow-hidden">
                    <img src={src} alt={a.filename} className="h-40 w-full object-cover" />
                    {/* флажок обложки */}
                    <label className="absolute top-2 left-2 bg-white/80 rounded px-2 py-1 text-xs inline-flex items-center gap-1">
                      <input
                        type="radio"
                        name="cover"
                        checked={isCover}
                        onChange={() => setCoverKey(a.id)}
                        disabled={marked}
                      />
                      Обложка
                    </label>
                    {/* пометка к удалению */}
                    <button
                      type="button"
                      onClick={() => toggleDelete(a.id)}
                      className={`absolute top-2 right-2 text-xs px-2 py-1 rounded ${
                        marked ? "bg-red-600 text-white" : "bg-black/70 text-white"
                      }`}
                    >
                      {marked ? "Отменить" : "Удалить"}
                    </button>
                    {/* бейдж "к удалению" */}
                    {marked && (
                      <span className="absolute bottom-2 left-2 bg-red-600 text-white text-xs px-2 py-1 rounded">
                        К удалению
                      </span>
                    )}
                  </figure>
                );
              })}
            </div>
          ) : (
            <div className="text-sm text-neutral-500">Пока нет фото.</div>
          )}
        </div>
      </section>

      {/* ===== Сохранить всё ===== */}
      <div className="flex justify-end">
        <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
          {saveMut.isPending ? "Сохраняем…" : "Сохранить"}
        </Button>
      </div>
    </main>
  );
}
