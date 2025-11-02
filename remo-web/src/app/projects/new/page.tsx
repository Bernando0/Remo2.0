// app/(dashboard)/projects/new/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useAuth } from "@/stores/auth";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

import { fetchCities, type City } from "@/lib/cities";
import { fetchServices, mapToProjectServices, type Service } from "@/lib/services";
import { createProject } from "@/lib/projects";

const PROPERTY_TYPES = [
  { value: "APARTMENT", label: "Квартира" },
  { value: "HOUSE", label: "Дом" },
  { value: "OFFICE", label: "Офис" },
  { value: "RETAIL", label: "Ритейл" },
  { value: "WAREHOUSE", label: "Склад" },
  { value: "OTHER", label: "Другое" },
] as const;

type NewForm = {
  title: string;
  cityId: string;
  description: string;
  propertyType?: (typeof PROPERTY_TYPES)[number]["value"];
  area?: string;             // вводим как строку, конвертим перед отправкой
  budgetEstimated?: string;  // вводим как строку, конвертим перед отправкой
};

// простой пикер (если у тебя уже есть общий — используй его)
import ServiceCategoryPicker from "@/components/ServiceCategoryPicker";

export default function ProjectCreatePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { me } = useAuth();

  // 1) справочники
  const { data: allCities = [] } = useQuery<City[]>({
    queryKey: ["cities"],
    queryFn: () => fetchCities({ take: 200, sortBy: "nameRu" }),
    staleTime: 5 * 60_000,
  });

  const { data: allServices = [] } = useQuery<Service[]>({
    queryKey: ["services"],
    queryFn: () => fetchServices({ active: true }),
    staleTime: 5 * 60_000,
  });

  // 2) форма
  const [form, setForm] = useState<NewForm>({
    title: "",
    description: "",
    cityId: "",
    propertyType: undefined,
    area: "",
    budgetEstimated: "",
  });

  // префилл города из профиля пользователя
  useEffect(() => {
    if (!me) return;
    if (form.cityId) return;
    const id = (me as any).cityId as string | undefined;
    if (id) setForm((f) => ({ ...f, cityId: String(id) }));
  }, [me]); // eslint-disable-line react-hooks/exhaustive-deps

  // 3) выбор услуг: serviceId -> categoryIds[]
  const [selectedServiceCategories, setSelectedServiceCategories] = useState<
    Record<string, string[]>
  >({});

  const handleServiceCategoryChange = (serviceId: string, categoryIds: string[]) => {
    setSelectedServiceCategories((prev) => ({ ...prev, [serviceId]: categoryIds }));
  };

  // плоский массив всех категорий (для обратной совместимости бекенда)
  const allSelectedCategoryIds = useMemo(() => {
    const ids: string[] = [];
    Object.values(selectedServiceCategories).forEach((cats) => ids.push(...cats));
    return ids;
  }, [selectedServiceCategories]);

  // утилита
  const toNum = (v?: string): number | undefined =>
    v && v.trim() !== "" ? Number(v) : undefined;

  // 4) сабмит
  const createMut = useMutation({
    mutationFn: async () => {
      if (!me?.id) throw new Error("Нет авторизации: неизвестен клиент");

      const servicesPayload = mapToProjectServices(selectedServiceCategories);

      if (!form.title.trim()) throw new Error("Укажите название проекта");
      if (!form.description.trim()) throw new Error("Добавьте описание");
      if (!form.cityId) throw new Error("Выберите город");
      if (allSelectedCategoryIds.length === 0 && servicesPayload.length === 0) {
        throw new Error("Выберите хотя бы одну категорию в любой услуге");
      }

      // важно: отправляем И categoryIds, И services
      return createProject({
        title: form.title.trim(),
        description: form.description.trim(),
        cityId: form.cityId,
        clientId: String(me.id),
        categoryIds: allSelectedCategoryIds,
        services: servicesPayload,
        propertyType: form.propertyType || undefined,
        area: toNum(form.area),
        budgetEstimated: toNum(form.budgetEstimated),
      });
    },
    onSuccess: async (project) => {
      toast.success("Проект создан");
      await qc.invalidateQueries({ queryKey: ["projects", "mine"] });
      router.push(`/projects/${project.id}`);
    },
    onError: (e: any) => {
      const msg = e?.response?.data?.message || e?.message || "Не удалось создать проект";
      toast.error(msg);
    },
  });

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Новый проект</h1>
        <Button variant="secondary" onClick={() => router.back()}>
          Назад
        </Button>
      </header>

      {/* Основные поля */}
      <section className="rounded-2xl border bg-white p-5 space-y-3">
        <label className="block">
          <div className="text-sm text-neutral-600 mb-1">Название проекта</div>
          <Input
            placeholder="Например, Ремонт кухни"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          />
        </label>

        <label className="block">
          <div className="text-sm text-neutral-600 mb-1">Город</div>
          <select
            className="h-10 w-full rounded-xl border bg-white px-3 text-sm"
            value={form.cityId}
            onChange={(e) => setForm((f) => ({ ...f, cityId: e.target.value }))}
          >
            <option value="">Выберите город</option>
            {allCities.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.nameRu || c.nameEn || c.slug || c.id}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <div className="text-sm text-neutral-600 mb-1">Описание</div>
          <Textarea
            rows={6}
            placeholder="Опишите задачи и пожелания…"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
        </label>

        {/* Тип / Площадь / Бюджет */}
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <div className="text-sm text-neutral-600 mb-1">Тип помещения</div>
            <select
              className="h-10 w-full rounded-xl border bg-white px-3 text-sm"
              value={form.propertyType ?? ""}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  propertyType: (e.target.value || undefined) as NewForm["propertyType"],
                }))
              }
            >
              <option value="">Не указано</option>
              {PROPERTY_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <div className="text-sm text-neutral-600 mb-1">Площадь, м²</div>
            <Input
              type="number"
              inputMode="decimal"
              placeholder="Напр. 45"
              value={form.area ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
            />
          </label>

          <label className="block">
            <div className="text-sm text-neutral-600 mb-1">Бюджет, ₸</div>
            <Input
              type="number"
              inputMode="numeric"
              placeholder="Напр. 900000"
              value={form.budgetEstimated ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, budgetEstimated: e.target.value }))}
            />
          </label>
        </div>
      </section>

      {/* Услуги и категории */}
      <section className="rounded-2xl border bg-white p-5 space-y-3">
        <h2 className="font-medium">Услуги и категории</h2>
        <p className="text-sm text-neutral-500 mb-3">
          Выберите услуги и конкретные категории, которые нужны в проекте
        </p>

        <ServiceCategoryPicker
          services={allServices}
          selectedServiceCategories={selectedServiceCategories}
          onChange={handleServiceCategoryChange}
        />

        {allSelectedCategoryIds.length === 0 && (
          <p className="text-xs text-red-600 mt-2">Выберите хотя бы одну категорию</p>
        )}
      </section>

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={() => router.back()}>
          Отмена
        </Button>
        <Button onClick={() => createMut.mutate()} disabled={createMut.isPending}>
          {createMut.isPending ? "Создаём…" : "Создать проект"}
        </Button>
      </div>
    </main>
  );
}
