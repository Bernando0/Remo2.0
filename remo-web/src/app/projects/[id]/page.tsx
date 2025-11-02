// app/projects/[id]/page.tsx
"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  getProject,
  listProjectAttachments,
  type Project,
  type ProjectAttachment,
} from "@/lib/projects";
import { fetchServices, type Service } from "@/lib/services";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/stores/auth";
import { ContactButton } from "@/components/chat/ContactButton";
import RecommendedContractors from "./RecommendedContractors";
import { useProjectActivity } from "@/stores/projectActivity";

// Иконки (совместимы с lucide-react@0.544.0)
import {
  Paintbrush,
  Hammer,
  Wrench,
  Briefcase,
  ToolCase,
  Image as Wallpaper,
  X as XIcon,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const makePublicUrl = (u?: string | null) => {
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  const base = process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE || "";
  return `${base}${u.startsWith("/") ? "" : "/"}${u}`;
};

const PROPERTY_LABEL: Record<string, string> = {
  APARTMENT: "Квартира",
  HOUSE: "Дом",
  OFFICE: "Офис",
  RETAIL: "Ритейл",
  WAREHOUSE: "Склад",
  OTHER: "Другое",
};

/* ────────────────────────────────────────────────────────────
   Хелперы для секции «Услуги» (как в профилях)
   ──────────────────────────────────────────────────────────── */
function ServiceIcon({ slug, name }: { slug?: string; name: string }) {
  const s = (slug || name || "").toLowerCase();
  if (s.includes("отдел") || s.includes("покра") || s.includes("шпак")) return <Paintbrush className="h-5 w-5" />;
  if (s.includes("столяр") || s.includes("монтаж") || s.includes("перегород")) return <Hammer className="h-5 w-5" />;
  if (s.includes("сантех") || s.includes("тех")) return <Wrench className="h-5 w-5" />;
  if (s.includes("окн") || s.includes("двер")) return <ToolCase className="h-5 w-5" />;
  if (s.includes("обои")) return <Wallpaper className="h-5 w-5" />;
  return <Briefcase className="h-5 w-5" />;
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-neutral-800 bg-white">
      {children}
    </span>
  );
}

// универсальный извлекатель ID категорий из разных форматов сервиса
function extractCategoryIdsFromService(svc: any): string[] {
  if (!svc) return [];
  if (Array.isArray(svc.categoryIds) && svc.categoryIds.length) return svc.categoryIds;
  if (Array.isArray(svc.categories) && svc.categories.length) {
    return svc.categories.map((c: any) => c?.id).filter(Boolean);
  }
  if (Array.isArray(svc.selectedCategories) && svc.selectedCategories.length) {
    return svc.selectedCategories.map((x: any) => x?.category?.id).filter(Boolean);
  }
  return [];
}

/* ────────────────────────────────────────────────────────────
   Лайтбокс (простая реализация без зависимостей)
   ──────────────────────────────────────────────────────────── */
function Lightbox({
  urls,
  index,
  onClose,
  setIndex,
}: {
  urls: string[];
  index: number;
  onClose: () => void;
  setIndex: (i: number) => void;
}) {
  const hasPrev = urls.length > 1;
  const hasNext = urls.length > 1;

  const prev = useCallback(() => {
    if (!urls.length) return;
    setIndex((index - 1 + urls.length) % urls.length);
  }, [index, setIndex, urls.length]);

  const next = useCallback(() => {
    if (!urls.length) return;
    setIndex((index + 1) % urls.length);
  }, [index, setIndex, urls.length]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, prev, next]);

  if (!urls.length) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-[1px] flex items-center justify-center p-4"
      aria-modal="true"
      role="dialog"
      onClick={onClose}
    >
      {/* Контейнер изображения; клики по нему не закрывают модалку */}
      <div className="relative max-w-6xl max-h-[90vh] w-full" onClick={(e) => e.stopPropagation()}>
        {/* Кнопка закрыть */}
        <button
          onClick={onClose}
          className="absolute -top-2 -right-2 rounded-full bg-white/90 p-2 shadow hover:bg-white"
          aria-label="Закрыть"
        >
          <XIcon className="h-5 w-5" />
        </button>

        {/* Картинка */}
        <div className="relative w-full h-[70vh] md:h-[80vh]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={urls[index]}
            alt=""
            className="mx-auto h-full w-auto max-w-full object-contain rounded-lg shadow-2xl"
            draggable={false}
          />
        </div>

        {/* Навигация */}
        {hasPrev && (
          <button
            onClick={prev}
            className="absolute left-0 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow hover:bg-white"
            aria-label="Предыдущее"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}
        {hasNext && (
          <button
            onClick={next}
            className="absolute right-0 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow hover:bg-white"
            aria-label="Следующее"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}

        {/* Пагинация */}
        <div className="mt-2 text-center text-sm text-white/80">
          {index + 1} / {urls.length}
        </div>
      </div>
    </div>
  );
}

export default function ProjectViewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { me } = useAuth();
  const { markAsViewed } = useProjectActivity();

  useEffect(() => {
    if (id) markAsViewed(id);
  }, [id, markAsViewed]);

  const { data: project } = useQuery<Project>({
    queryKey: ["project", id],
    queryFn: async () => {
      const data = await getProject(id);
      return data;
    },
  });

  const { data: shots = [] } = useQuery<ProjectAttachment[]>({
    queryKey: ["project", id, "attachments"],
    queryFn: () => listProjectAttachments(id),
  });

  // Загружаем справочник услуг
  const { data: allServices = [], isError: servicesError } = useQuery<Service[]>({
    queryKey: ["services"],
    queryFn: () => fetchServices(),
    staleTime: 5 * 60_000,
    retry: 2,
  });

  // Группируем категории проекта по услугам (гибко)
  const serviceGroups = useMemo(() => {
    if (!project) return [];

    // Попробуем собрать группы из project.services (новый формат)
    const groups: Array<{ service: Service; categories: Array<{ id: string; name: string }> }> = [];

    if (Array.isArray(project.services) && project.services.length && allServices.length) {
      for (const ps of project.services) {
        // 1) Определяем услугу
        const guessName = ps?.service?.name?.trim();
        const guessId = ps?.serviceId || ps?.service?.id;

        let fullService: Service | undefined;

        if (guessId) {
          fullService = allServices.find((s) => s.id === guessId);
        }
        if (!fullService && guessName) {
          const lc = guessName.toLowerCase();
          fullService = allServices.find(
            (s) => s.name.toLowerCase() === lc || (s.slug && s.slug.toLowerCase() === lc)
          );
        }

        // если даже так не нашли — пропускаем
        if (!fullService) continue;

        // 2) Извлекаем категории этой услуги, которые выбраны в проекте
        const pickedIds = new Set(extractCategoryIdsFromService(ps));
        if (pickedIds.size === 0) continue;

        const svcCats = (fullService.categories || []).filter((c) => pickedIds.has(c.id));
        if (svcCats.length === 0) continue;

        groups.push({
          service: fullService,
          categories: svcCats.map((c) => ({ id: c.id, name: c.name })),
        });
      }
    }

    // Если из services ничего не собрали — откатываемся на корневые categoryIds/categories
    if (groups.length === 0 && allServices.length) {
      const flatIds =
        (project.categoryIds && project.categoryIds.length
          ? project.categoryIds
          : (project.categories || []).map((c: any) => c?.id).filter(Boolean)) || [];

      if (flatIds.length) {
        for (const svc of allServices) {
          const svcCats = (svc.categories || []).filter((c) => flatIds.includes(c.id));
          if (svcCats.length) {
            groups.push({
              service: svc,
              categories: svcCats.map((c) => ({ id: c.id, name: c.name })),
            });
          }
        }
      }
    }

    return groups;
  }, [project, allServices]);

  // Лайтбокс состояние
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  // Список публичных URL картинок для лайтбокса (в порядке показа)
  const shotUrls = useMemo(
    () =>
      shots
        .map((a) => makePublicUrl(a.url) || makePublicUrl(`/attachments/${a.id}`) || "")
        .filter(Boolean),
    [shots]
  );

  const openLightboxAt = (i: number) => {
    if (!shotUrls.length) return;
    setLightboxIndex(i);
    setLightboxOpen(true);
  };

  if (!project) return <div className="p-6">Загрузка…</div>;

  const role = me?.role;
  const isClient = role === "CLIENT";
  const isContractor = role === "CONTRACTOR";
  const ownerId = (project as any)?.clientId;
  const isOwner = isClient && ownerId && String(me?.id) === String(ownerId);

  const propertyType = (project as any)?.propertyType as string | undefined;
  const area = (project as any)?.area as number | undefined;
  const budgetEstimated = (project as any)?.budgetEstimated as number | undefined;
  const cityId = (project as any)?.cityId as string | undefined;

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-6">
      {/* Шапка */}
      <section className="relative rounded-2xl border bg-white p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold">{project.title}</h1>

            <div className="mt-2 flex flex-wrap gap-2 text-sm text-neutral-700">
              {cityId && (
                <span className="inline-flex items-center rounded-full border px-2 py-0.5 bg-neutral-50">
                  Город ID: {cityId}
                </span>
              )}
              {propertyType && (
                <span className="inline-flex items-center rounded-full border px-2 py-0.5 bg-neutral-50">
                  Тип: {PROPERTY_LABEL[propertyType] ?? propertyType}
                </span>
              )}
              {typeof area === "number" && (
                <span className="inline-flex items-center rounded-full border px-2 py-0.5 bg-neutral-50">
                  Площадь: {area} м²
                </span>
              )}
              {typeof budgetEstimated === "number" && (
                <span className="inline-flex items-center rounded-full border px-2 py-0.5 bg-neutral-50">
                  Бюджет: {budgetEstimated.toLocaleString("ru-RU")} ₸
                </span>
              )}
            </div>

            {project.description && (
              <p className="mt-4 leading-7 text-neutral-800 whitespace-pre-wrap">
                {project.description}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 shrink-0">
            {isOwner && (
              <Button variant="secondary" onClick={() => router.push(`/projects/${project.id}/edit`)}>
                Редактировать проект
              </Button>
            )}
            {isContractor && <ContactButton projectId={project.id} />}
          </div>
        </div>
      </section>

      {/* Услуги (как в профилях) */}
      <section className="rounded-3xl border bg-white p-6 shadow-sm">
        <h2 className="text-3xl font-semibold mb-6">Услуги</h2>
        {servicesError || serviceGroups.length === 0 ? (
          <div className="text-sm text-neutral-500">Услуги не указаны</div>
        ) : (
          <div className="grid gap-10 md:grid-cols-2">
            {serviceGroups.map((group) => (
              <div key={group.service.id}>
                <div className="mb-4 flex items-center gap-3">
                  <span className="grid h-8 w-8 place-items-center rounded-xl border bg-white">
                    <ServiceIcon slug={(group.service as any).slug} name={group.service.name} />
                  </span>
                  <h3 className="text-xl font-medium">{group.service.name}</h3>
                </div>
                <div className="flex flex-wrap gap-3">
                  {group.categories
                    .slice()
                    .sort((a, b) => a.name.localeCompare(b.name, "ru"))
                    .map((cat) => (
                      <Chip key={cat.id}>{cat.name}</Chip>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Фото */}
      <section className="rounded-2xl border bg-white p-5">
        <h3 className="font-medium mb-3">Фотографии</h3>
        {shots.length ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {shots.map((a, i) => {
              const url = makePublicUrl(a.url) || makePublicUrl(`/attachments/${a.id}`) || "";
              return (
                <button
                  key={a.id}
                  type="button"
                  className="relative group"
                  onClick={() => openLightboxAt(i)}
                  aria-label={`Открыть фото ${i + 1}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={a.filename || "Фото"}
                    className="w-full h-40 rounded-lg border object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="pointer-events-none absolute inset-0 rounded-lg bg-black/0 group-hover:bg-black/10 transition" />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-sm text-neutral-500">Пока нет фото.</div>
        )}
      </section>

      {/* Рекомендации для клиента — не падаем на 404 */}
      {!(me?.role === "CONTRACTOR") && (
        <RecommendedContractors
          projectId={project.id}
          projectCityId={cityId}
        />
      )}

      {/* Лайтбокс */}
      {lightboxOpen && (
        <Lightbox
          urls={shotUrls}
          index={lightboxIndex}
          setIndex={(i) => setLightboxIndex(i)}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </main>
  );
}
