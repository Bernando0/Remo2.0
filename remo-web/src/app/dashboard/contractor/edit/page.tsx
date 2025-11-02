// src/app/dashboard/profile/contractor-edit/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useAuth } from "@/stores/auth";

import { updateProfile } from "@/lib/me";
import { fetchCities, type City } from "@/lib/cities";
import { fetchServices, type Service } from "@/lib/services";

import {
  getMyContractor,
  updateMyContractor,
  listContractorAttachments,
  uploadContractorAttachment,
  deleteContractorAttachment,
  type Attachment,
  makePublicUrl,
  uploadMyAvatar,
  setMyAvatarUrl,
  mapToProjectServices,
} from "@/lib/contractor";

import ServiceCategoryPicker from "@/components/ServiceCategoryPicker";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_IMAGE_MB = 20;

type NewFile = { file: File; url: string; tempKey: string };

export default function ContractorEditWithServices() {
  const router = useRouter();
  const qc = useQueryClient();
  const { me } = useAuth();

  /* ───────── города ───────── */
  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["cities"],
    queryFn: () => fetchCities({ take: 100, sortBy: "nameRu" }),
    staleTime: 5 * 60_000,
  });

  /* ───────── услуги ───────── */
  const { data: services = [] } = useQuery<Service[]>({
    queryKey: ["services"],
    queryFn: () => fetchServices(),
    staleTime: 5 * 60_000,
    onError: (e: any) => {
      console.error("Ошибка загрузки услуг:", e);
      toast.error("Не удалось загрузить список услуг");
    },
  });

  /* ───────── редирект не-исполнителя ───────── */
  useEffect(() => {
    if (me && me.role !== "CONTRACTOR") {
      toast.error("Доступно только для исполнителей");
      router.replace("/dashboard/profile");
    }
  }, [me, router]);

  /* ───────── профиль исполнителя + вложения ───────── */
  const { data: contractor, isLoading: loadingProfile } = useQuery({
    queryKey: ["contractor", "me"],
    queryFn: getMyContractor,
    enabled: !!me && me.role === "CONTRACTOR",
  });

  const { data: attachments = [], isLoading: loadingAtt } = useQuery<Attachment[]>({
    queryKey: ["contractor", "attachments"],
    queryFn: listContractorAttachments,
    enabled: !!me && me.role === "CONTRACTOR",
  });

  /* ───────── аватар ───────── */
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
      qc.invalidateQueries({ queryKey: ["contractor", "me"] });
    },
    onError: (e: any) => {
      toast.error(e?.response?.data?.message ?? "Не удалось обновить аватар");
    },
  });

  /* ───────── город ───────── */
  const [selectedCityId, setSelectedCityId] = useState<string>("");

  useEffect(() => {
    if (contractor && cities.length > 0) {
      const cityFromContractor = (contractor as any).cityId || (contractor as any).city;
      if (cityFromContractor) {
        if (typeof cityFromContractor === "object" && cityFromContractor.id) {
          setSelectedCityId(String(cityFromContractor.id));
        } else if (typeof cityFromContractor === "string" || typeof cityFromContractor === "number") {
          const str = String(cityFromContractor);
          const byId = cities.find((c) => String(c.id) === str);
          if (byId) setSelectedCityId(String(byId.id));
          else {
            const bySlug = cities.find(
              (c) => c.slug === str || c.nameRu === str || c.nameEn === str
            );
            if (bySlug) setSelectedCityId(String(bySlug.id));
          }
        }
      }
    }
    if (!selectedCityId && me && cities.length > 0) {
      const userCity = (me as any).cityId || (me as any).city;
      if (userCity) {
        if (typeof userCity === "object" && userCity.id) {
          setSelectedCityId(String(userCity.id));
        } else if (typeof userCity === "string" || typeof userCity === "number") {
          const str = String(userCity);
          const found =
            cities.find((c) => String(c.id) === str || c.slug === str) ||
            cities.find((c) => c.nameRu === str || c.nameEn === str);
          if (found) setSelectedCityId(String(found.id));
        }
      }
    }
  }, [contractor, me, cities, selectedCityId]);

  /* ───────── общие поля ───────── */
  const [companyName, setCompanyName] = useState("");
  const [about, setAbout] = useState("");

  /* ───────── выбранные услуги/категории ───────── */
  const [selectedServiceCategories, setSelectedServiceCategories] =
    useState<Record<string, string[]>>({});

  /* ───────── первичная инициализация ───────── */
  useEffect(() => {
    if (!contractor || services.length === 0) return;

    setCompanyName(contractor.companyName ?? "");
    setAbout(contractor.about ?? "");

    // Индексы для сопоставления по имени, если нет id
    const svcById = new Map<string, Service>();
    const svcByName = new Map<string, Service>();
    const catNameIndexByService = new Map<string, Map<string, string>>(); // serviceId -> (lowerName -> categoryId)

    for (const s of services) {
      svcById.set(String(s.id), s);
      if (s.name) svcByName.set(s.name.trim().toLowerCase(), s);
      const idx = new Map<string, string>();
      for (const c of s.categories ?? []) {
        if (!c?.name) continue;
        idx.set(c.name.trim().toLowerCase(), String(c.id));
      }
      catNameIndexByService.set(String(s.id), idx);
    }

    const preset: Record<string, string[]> = {};

    const pushCats = (serviceId: string, catIds: string[]) => {
      if (!serviceId || !catIds.length) return;
      const sid = String(serviceId);
      const arr = preset[sid] ?? [];
      const set = new Set(arr);
      for (const id of catIds) if (id) set.add(String(id));
      preset[sid] = Array.from(set);
    };

    // 1) Основной источник — contractor.services
    if (Array.isArray((contractor as any).services) && (contractor as any).services.length) {
      for (const link of (contractor as any).services) {
        let resolvedServiceId: string | undefined = link?.serviceId ? String(link.serviceId) : undefined;

        if (!resolvedServiceId) {
          const name = link?.service?.name?.toLowerCase?.();
          const byName = name ? svcByName.get(name) : undefined;
          if (byName) resolvedServiceId = String(byName.id);
        }
        if (!resolvedServiceId) continue; // не смогли распознать услугу

        const catIdx = catNameIndexByService.get(resolvedServiceId) ?? new Map<string, string>();
        const collected: string[] = [];

        // a) явные id
        if (Array.isArray(link?.categoryIds) && link.categoryIds.length) {
          collected.push(...link.categoryIds.map(String));
        }

        // b) из link.categories по имени
        if (Array.isArray(link?.categories)) {
          for (const cat of link.categories) {
            const nm = cat?.name?.trim()?.toLowerCase?.();
            const id = nm ? catIdx.get(nm) : undefined;
            if (id) collected.push(id);
          }
        }

        // c) из selectedCategories.category.name по имени
        if (Array.isArray(link?.selectedCategories)) {
          for (const sc of link.selectedCategories) {
            const nm = sc?.category?.name?.trim()?.toLowerCase?.();
            const id = nm ? catIdx.get(nm) : undefined;
            if (id) collected.push(id);
          }
        }

        pushCats(resolvedServiceId, collected);
      }
    }

    // 2) Fallback — contractor.categoryIds разнести по услугам
    if (Object.keys(preset).length === 0) {
      const ids = ((contractor as any)?.categoryIds ?? []).map((x: any) => String(x));
      if (ids.length) {
        for (const s of services) {
          const cats = (s.categories ?? []).filter((c) => ids.includes(String(c.id))).map((c) => String(c.id));
          if (cats.length) pushCats(String(s.id), cats);
        }
      }
    }

    setSelectedServiceCategories(preset);
  }, [contractor, services]);

  const handleServiceCategoryChange = (serviceId: string, categoryIds: string[]) => {
    setSelectedServiceCategories((prev) => ({ ...prev, [serviceId]: categoryIds }));
  };

  const allSelectedCategoryIds = useMemo(() => {
    const ids: string[] = [];
    Object.values(selectedServiceCategories).forEach((arr) => ids.push(...arr));
    return ids;
  }, [selectedServiceCategories]);

  /* ───────── галерея ───────── */
  const [newFiles, setNewFiles] = useState<NewFile[]>([]);
  useEffect(
    () => () => {
      newFiles.forEach((n) => URL.revokeObjectURL(n.url));
    },
    [newFiles]
  );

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
      items.push({ file, url: URL.createObjectURL(file), tempKey: `new:${start + idx}` });
    });
    if (items.length) setNewFiles((prev) => [...prev, ...items]);
  };

  const [toDelete, setToDelete] = useState<Set<string>>(new Set());
  const toggleDelete = (id: string) => {
    setToDelete((prev) => {
      const cp = new Set(prev);
      cp.has(id) ? cp.delete(id) : cp.add(id);
      return cp;
    });
  };

  const defaultCoverKey = useMemo(() => attachments[0]?.id ?? null, [attachments]);
  const [coverKey, setCoverKey] = useState<string | null>(null);
  useEffect(() => {
    if (attachments.length && coverKey == null) setCoverKey(defaultCoverKey);
  }, [attachments, coverKey, defaultCoverKey]);

  /* ───────── сохранение ───────── */
  const saveMut = useMutation({
    mutationFn: async () => {
      // 1) Загружаем новые фото
      const uploadedMap = new Map<string, string>();
      for (const n of newFiles) {
        const a = await uploadContractorAttachment(n.file);
        uploadedMap.set(n.tempKey, a.id);
      }

      // 2) Удаляем помеченные
      for (const id of toDelete) await deleteContractorAttachment(id);

      // 3) Собираем services и categoryIds (как в проекте)
      const mapped = mapToProjectServices(selectedServiceCategories)
        .map((s) => ({
          serviceId: String(s.serviceId),
          categoryIds: (s.categoryIds ?? []).filter(Boolean).map(String),
        }))
        .filter((s) => s.categoryIds.length > 0);

      const hasSelection = mapped.length > 0;

      const finalServices = hasSelection
        ? mapped
        : ((contractor as any)?.services ?? []).map((s: any) => ({
            serviceId: String(s.serviceId),
            categoryIds:
              (s.categoryIds ?? [])?.map((x: any) => String(x)).filter(Boolean) ?? [],
          }));

      const finalCategoryIds = hasSelection
        ? mapped.flatMap((s) => s.categoryIds).map(String)
        : (((contractor as any)?.categoryIds ?? []).map((x: any) => String(x)).filter(Boolean));

      // 4) Payload
      const payload = {
        contractorId: (contractor as any)?.id,
        companyName: companyName || undefined,
        about: about || undefined,
        categoryIds: finalCategoryIds,
        services: finalServices,
      } as any;

      console.log("📤 PATCH payload:", payload);
      await updateMyContractor(payload);

      // 5) Город
      if (selectedCityId) {
        try {
          await updateProfile({ cityId: selectedCityId });
        } catch (e) {
          console.error("Не удалось обновить город:", e);
        }
      }

      // (опционально) если появится API для установки обложки — здесь можно применить coverKey
      // if (coverKey) { ... }
    },
    onSuccess: async () => {
      toast.success("Профиль сохранён");
      setNewFiles([]);
      setToDelete(new Set());
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["contractor", "me"] }),
        qc.invalidateQueries({ queryKey: ["contractor", "attachments"] }),
        qc.invalidateQueries({ queryKey: ["me"] }),
      ]);
      router.push("/dashboard/profile");
    },
    onError: (e: any) => {
      console.error("Ошибка PATCH /contractor-profile/me", e?.response?.data);
      toast.error(e?.response?.data?.message ?? "Не удалось сохранить профиль");
    },
  });

  if (loadingProfile) return <div className="p-6">Загрузка…</div>;

  const imgSrc = (a: Attachment) => makePublicUrl(a.url) ?? a.url;

  return (
    <main className="mx-auto max-w-3xl p-6 space-y-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Редактирование профиля исполнителя</h1>
        <Button variant="secondary" onClick={() => router.push("/dashboard/profile")}>
          Назад в профиль
        </Button>
      </header>

      {/* Основные поля */}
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

      {/* Город */}
      <section className="rounded-2xl border bg-white p-5 space-y-3">
        <h2 className="font-medium">Город</h2>
        <select
          className="h-10 w-full rounded-xl border bg-white px-3 text-sm"
          value={selectedCityId}
          onChange={(e) => setSelectedCityId(e.target.value)}
        >
          <option value="">Не указан</option>
          {cities.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.nameRu || c.nameEn || c.slug || c.id}
            </option>
          ))}
        </select>
      </section>

      {/* Аватар */}
      <section className="rounded-2xl border bg-white p-5 space-y-3">
        <h2 className="font-medium">Аватар</h2>
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center px-3 h-10 rounded-md border cursor-pointer hover:bg-neutral-50 transition">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)}
              />
              Выбрать файл
            </label>
            {avatarFile && <span className="text-sm text-neutral-600">{avatarFile.name}</span>}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-neutral-600 whitespace-nowrap">или</span>
            <Input
              value={avatarUrlInput}
              onChange={(e) => setAvatarUrlInput(e.target.value)}
              placeholder="Вставьте URL картинки…"
            />
          </div>
          <Button
            onClick={() => avatarMut.mutate()}
            disabled={avatarMut.isPending || (!avatarFile && !avatarUrlInput.trim())}
            className="self-start"
          >
            {avatarMut.isPending ? "Сохраняем…" : "Обновить аватар"}
          </Button>
        </div>
      </section>

      {/* Услуги и категории */}
      <section className="rounded-2xl border bg-white p-5 space-y-3">
        <h2 className="font-medium">Услуги и категории</h2>
        <p className="text-sm text-neutral-500 mb-3">
          Выберите услуги, которые вы предоставляете, и конкретные категории в каждой из них
        </p>
        <ServiceCategoryPicker
          services={services}
          selectedServiceCategories={selectedServiceCategories}
          onChange={handleServiceCategoryChange}
        />
        {allSelectedCategoryIds.length === 0 && (
          <p className="text-xs text-red-600 mt-2">Выберите хотя бы одну категорию</p>
        )}
      </section>

      {/* Портфолио */}
      <section className="rounded-2xl border bg-white p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-medium">Портфолио</h2>
            <p className="text-sm text-neutral-500">
              Поддерживаются: JPG/PNG/WebP/AVIF. До {MAX_IMAGE_MB} MB на файл.
            </p>
          </div>
          <label className="inline-flex items-center px-3 h-10 rounded-md border cursor-pointer hover:bg-neutral-50 transition">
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

        {!!newFiles.length && (
          <div>
            <div className="text-sm font-medium mb-2">Новые (будут загружены при сохранении):</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {newFiles.map((n) => (
                <figure key={n.tempKey} className="relative border rounded-lg overflow-hidden">
                  <img src={n.url} className="h-40 w-full object-cover" alt="" />
                  <label className="absolute top-2 left-2 bg-white/90 rounded px-2 py-1 text-xs inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="cover"
                      checked={coverKey === n.tempKey}
                      onChange={() => setCoverKey(n.tempKey)}
                    />
                    Обложка
                  </label>
                  <button
                    type="button"
                    className="absolute top-2 right-2 bg-black/70 hover:bg-black text-white text-xs px-2 py-1 rounded transition"
                    onClick={() => setNewFiles((prev) => prev.filter((x) => x.tempKey !== n.tempKey))}
                  >
                    Убрать
                  </button>
                </figure>
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="text-sm font-medium mb-2">Текущие фото:</div>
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
                    <label className="absolute top-2 left-2 bg-white/90 rounded px-2 py-1 text-xs inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        name="cover"
                        checked={isCover}
                        onChange={() => setCoverKey(a.id)}
                        disabled={marked}
                      />
                      Обложка
                    </label>
                    <button
                      type="button"
                      onClick={() => toggleDelete(a.id)}
                      className={`absolute top-2 right-2 text-xs px-2 py-1 rounded transition ${
                        marked ? "bg-red-600 text-white" : "bg-black/70 hover:bg-black text-white"
                      }`}
                    >
                      {marked ? "Отменить" : "Удалить"}
                    </button>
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

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={() => router.push("/dashboard/profile")}>
          Отменить
        </Button>
        <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
          {saveMut.isPending ? "Сохраняем…" : "Сохранить изменения"}
        </Button>
      </div>
    </main>
  );
}
