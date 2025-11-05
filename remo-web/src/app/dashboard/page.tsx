// src/app/(dashboard)/DashboardHome.tsx
"use client";

import Link from "next/link";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { getMe } from "@/lib/me";
import { fetchRecommendedProjectsByContractor } from "@/lib/recommendations";
import {
  Hammer, Zap, ShowerHead, Ruler, DoorOpen, Sofa, Construction, Palette,
} from "lucide-react";
import { listMyProjects, listProjectAttachments } from "@/lib/projects";
import ContractorCard from "@/components/contractor/ContractorCard";
import { searchContractors } from "@/lib/contractors";
import FavoriteButton from "@/components/FavoriteButton";
import {
  listFavoriteProjects,
  listFavoriteContractors, // ⬅️ добавлено
  makeUrl as makeFileUrl,
} from "@/lib/favorites";

// формат "до 900 000 ₸"
const fmtKZT = (n?: number | null) =>
  typeof n === "number" ? `${n.toLocaleString("ru-KZ")} ₸` : "—";

// если аватар/фото приходит относительным путём — склеиваем
const makeUrl = (u?: string | null) => makeFileUrl(u);

// ───────────────────────────────────────────────
// Родитель: только me-запрос и роутинг по ролям
// ───────────────────────────────────────────────
export default function DashboardHome() {
  const { data: me, isLoading } = useQuery({
    queryKey: ["me"],
    queryFn: getMe,
    staleTime: 60_000,
  });

  if (isLoading || !me) return <div className="p-6">Загрузка…</div>;

  if (me.role === "CLIENT") return <ClientHome />;
  if (me.role === "CONTRACTOR") return <ContractorHome me={me} />;
  if (me.role === "ADMIN") return <AdminHome />;

  return <div className="p-6">Роль не определена</div>;
}

// ───────────────────────────────────────────────
// Клиент
// ───────────────────────────────────────────────
function ClientHome() {
  // Берём до двух последних проектов пользователя
  const { data: myProjects = [], isLoading: projLoading } = useQuery({
    queryKey: ["my-projects", { take: 2 }],
    queryFn: () => listMyProjects({ take: 2 }),
    staleTime: 60_000,
  });

  // Рандом/подборка исполнителей для блока «Рекомендуемые»
  const { data: contractors = [], isLoading: contractorsLoading } = useQuery({
    queryKey: ["home-contractors"],
    queryFn: () => searchContractors({ take: 4 }),
    staleTime: 60_000,
  });

  // ⬇️ НОВОЕ: реальные избранные исполнители клиента
  const {
    data: favCons = { items: [] as any[] },
    isLoading: favConsLoading,
  } = useQuery({
    queryKey: ["favorites", "contractors", { take: 8 }],
    queryFn: () => listFavoriteContractors({ take: 8 }),
    staleTime: 60_000,
  });

  const services = [
    { icon: Hammer, label: "Отделочные работы" },
    { icon: Zap, label: "Электрика" },
    { icon: ShowerHead, label: "Сантехника" },
    { icon: Ruler, label: "Полы и плитка" },
    { icon: DoorOpen, label: "Двери и окна" },
    { icon: Sofa, label: "Мебель и сборка" },
    { icon: Construction, label: "Строительные работы" },
    { icon: Palette, label: "Дизайн и визуализация" },
  ];

  const faqs = [
    { q: "Что такое Remo Pro?", a: "Платформа для поиска исполнителей и организации ремонта. Создайте проект — и получите отклики от проверенных специалистов." },
    { q: "Как найти подрядчика?", a: "Выберите категории или введите запрос в поиске. Можно также создать проект — исполнители сами предложат свои услуги." },
    { q: "Сколько это стоит?", a: "Для клиентов Remo бесплатен. Вы оплачиваете только работу исполнителя напрямую." },
    { q: "Как выбрать исполнителя?", a: "Смотрите рейтинг, отзывы, опыт и примеры работ. Можно добавить нескольких кандидатов в проект и сравнить предложения." },
    { q: "Как оставить отзыв?", a: "После завершения проекта откройте карточку и оставьте отзыв. Это помогает другим пользователям выбрать надёжного специалиста." },
    { q: "Можно ли работать с несколькими подрядчиками?", a: "Да. Вы можете приглашать нескольких исполнителей, обсуждать условия и выбрать лучшего." },
    { q: "Как начать чат с исполнителем?", a: "Перейдите в проект, нажмите «Написать» рядом с исполнителем. Общение и передача файлов происходят в Remo Pro." },
    { q: "Безопасно ли использовать Remo?", a: "Да, все пользователи проходят базовую проверку. Ваши персональные данные и платежные рекизиты защищены." },
  ];

  return (
    <div className="space-y-6">
      {/* Мои проекты */}
      <section className="rounded-2xl border bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[28px] font-extrabold leading-tight">
            Мои проекты {projLoading}
          </h2>
          <Link href="/dashboard/projects" className="rounded-full border px-3 py-1 text-sm hover:bg-neutral-50">
            Подробнее
          </Link>
        </div>

        {projLoading ? (
          <div className="text-sm text-neutral-600">Загрузка…</div>
        ) : myProjects.length === 0 ? (
          <div className="rounded-xl border border-dashed p-4 text-sm text-neutral-600">
            У вас пока нет проектов.{" "}
            <Link className="underline" href="/projects/new">Создать проект</Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {myProjects.slice(0, 2).map((p) => (
              <MiniProjectCard key={p.id} p={p as any} />
            ))}
          </div>
        )}
      </section>

      {/* ⬇️ НОВОЕ: Избранные исполнители */}
      <section className="rounded-2xl border bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[28px] font-extrabold leading-tight">
            Избранные исполнители{favConsLoading ? "" : ` (${favCons.items.length})`}
          </h2>
          <Link href="/dashboard/favorites" className="rounded-full border px-3 py-1 text-sm hover:bg-neutral-50">
            Все избранные
          </Link>
        </div>

        {favConsLoading ? (
          <div className="text-sm text-neutral-600">Загрузка избранных…</div>
        ) : favCons.items.length === 0 ? (
          <div className="text-sm text-neutral-600">Пока нет избранных исполнителей.</div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {favCons.items.map((c: any) => (
              <ContractorCard key={c.id} c={c} />
            ))}
          </div>
        )}
      </section>

      {/* Услуги */}
      <section className="rounded-2xl border bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[28px] font-extrabold leading-tight">Услуги</h2>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
          {services.map((s) => (
            <ServiceCard key={s.label} icon={s.icon} label={s.label} />
          ))}
        </div>
      </section>

      {/* Рекомендуемые исполнители */}
      <section className="rounded-2xl border bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[28px] font-extrabold leading-tight">Рекомендуемые исполнители</h2>
        </div>

        {contractorsLoading ? (
          <div className="text-sm text-neutral-600">Загрузка…</div>
        ) : contractors.length === 0 ? (
          <div className="text-sm text-neutral-600">Пока нет исполнителей.</div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {contractors.slice(0, 4).map((c) => (
              <ContractorCard key={c.id} c={c} />
            ))}
          </div>
        )}
      </section>

      {/* FAQ */}
      <section className="rounded-2xl border bg-white p-4">
        <h2 className="mb-3 text-[28px] font-extrabold leading-tight">FAQ</h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {faqs.map((f, i) => (
            <FAQCard key={i} q={f.q} a={f.a} />
          ))}
        </div>
      </section>
    </div>
  );
}

/* ───────────────── helper components ───────────────── */

function MiniProjectCard({ p }: { p: any /* Project */ }) {
  // 1) Подгружаем реальные вложения проекта (до 3 фото)
  const { data: atts = [] } = useQuery({
    queryKey: ["project", p.id, "attachments", "mini"],
    queryFn: () => listProjectAttachments(p.id),
    staleTime: 60_000,
  });

  const photoUrls: string[] =
    atts.length
      ? atts
          .slice(0, 3)
          .map((a: any) => a?.url)
          .filter(Boolean)
      : ((p?.photos as string[] | undefined) ??
         (p?.attachments?.map((a: any) => a?.url).filter(Boolean) ?? []))
          .slice(0, 3);

  // 2) Достаём услуги/категории из разных форматов проекта
  const chips: string[] = [];

  if (Array.isArray(p?.services) && p.services.length) {
    for (const svc of p.services) {
      const svcName =
        svc?.service?.name ||
        svc?.service?.title ||
        svc?.service?.nameRu ||
        null;

      if (svcName) chips.push(svcName);

      if (Array.isArray(svc?.selectedCategories)) {
        for (const sc of svc.selectedCategories) {
          const catName =
            sc?.category?.name ||
            sc?.category?.title ||
            sc?.category?.nameRu ||
            null;
          if (catName) chips.push(catName);
        }
      }

      if (Array.isArray(svc?.categories) && svc.categories.length) {
        for (const c of svc.categories) {
          const cname = c?.name || c?.title || c?.nameRu || null;
          if (cname) chips.push(cname);
        }
      }
    }
  }

  // фолбэк на корневые categories
  if (chips.length === 0 && Array.isArray(p?.categories)) {
    for (const c of p.categories) {
      const cname = c?.name || c?.nameRu || c?.title || c?.slug || null;
      if (cname) chips.push(cname);
    }
  }

  const uniqChips = Array.from(new Set(chips)).slice(0, 6);

  return (
    <article className="rounded-2xl border p-3">
      <Link href={`/projects/${p.id}`}>
        <h3 className="mb-1 text-sm font-semibold line-clamp-1">
          {p.title || `Проект #${p.id}`}
        </h3>

        {p.description && (
          <p className="mb-2 text-[13px] text-neutral-600 line-clamp-3">
            {p.description}
          </p>
        )}

        {/* Фото проекта */}
        <div className="mb-2 flex gap-2">
          {(photoUrls.length ? photoUrls : [null, null, null]).slice(0, 3).map((u, i) =>
            u ? (
              <div key={i} className="relative h-16 w-24 overflow-hidden rounded-md bg-neutral-100">
                <Image
                  src={makeUrl(u)}
                  alt=""
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              </div>
            ) : (
              <div key={i} className="h-16 w-24 rounded-md bg-neutral-200" />
            )
          )}
        </div>

        {/* Услуги / категории */}
        <div className="flex flex-wrap gap-1">
          {uniqChips.slice(0, 5).map((c, i) => (
            <span
              key={`${c}-${i}`}
              className="rounded-md bg-neutral-100 px-2 py-[2px] text-[11px]"
            >
              {c}
            </span>
          ))}
          {uniqChips.length > 5 && (
            <span className="rounded-md bg-neutral-100 px-2 py-[2px] text-[11px]">
              +{uniqChips.length - 5}
            </span>
          )}
        </div>
      </Link>
    </article>
  );
}

function ServiceCard({ icon: Icon, label }: { icon: any; label: string }) {
  return (
    <Link
      href={`/catalog?search=${encodeURIComponent(label)}`}
      className="flex h-24 flex-col items-center justify-center gap-2 rounded-2xl border hover:bg-neutral-50"
    >
      <Icon className="h-6 w-6" aria-hidden />
      <div className="text-center text-xs leading-tight">{label}</div>
    </Link>
  );
}

function FAQCard({ q, a }: { q: string; a: string }) {
  return (
    <div className="rounded-2xl border p-4">
      <div className="mb-1 text-sm font-semibold">{q}</div>
      <div className="text-sm text-neutral-600">{a}</div>
    </div>
  );
}

// ───────────────────────────────────────────────
// Подрядчик
// ───────────────────────────────────────────────
function ContractorHome({ me }: { me: any }) {
  const { data: rec, isLoading: recLoading } = useQuery({
    queryKey: ["rec-projects", { contractorId: me?.id, cityId: (me as any)?.cityId ?? null }],
    queryFn: () =>
      fetchRecommendedProjectsByContractor(String(me.id), {
        take: 8,
        cityId: (me as any)?.cityId || undefined,
      }),
    staleTime: 60_000,
  });

  // РЕАЛЬНЫЕ избранные проекты подрядчика
  const { data: fav = { items: [] as any[] }, isLoading: favLoading } = useQuery({
    queryKey: ["favorites", "projects", { take: 6 }],
    queryFn: () => listFavoriteProjects({ take: 6 }),
    staleTime: 60_000,
  });

  return (
    <div className="space-y-6">
      {/* Приветствие + сообщения (как было) */}
      <section className="rounded-2xl border bg-white p-4">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
          {/* Лево */}
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-extrabold">Привет, {me.name || "Мастер"}!</h1>
              <Link href="/dashboard/profile" className="rounded-full border px-3 py-1 text-sm hover:bg-neutral-50">
                Профиль
              </Link>
            </div>

            <div className="mt-3 inline-flex items-start gap-3 rounded-2xl border bg-neutral-50 p-3">
              <div className="h-16 w-16 overflow-hidden rounded-2xl bg-neutral-100" />
              <div className="min-w-0">
                <div className="text-sm font-semibold uppercase">{me.name}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  <span className="rounded-md bg-neutral-100 px-2 py-[2px] text-[11px]">ОТДЕЛКА</span>
                  <span className="rounded-md bg-neutral-100 px-2 py-[2px] text-[11px]">САНТЕХНИКА</span>
                  <span className="rounded-md bg-neutral-100 px-2 py-[2px] text-[11px]">+5</span>
                </div>
              </div>
            </div>
          </div>

          {/* Право — сообщения (заглушки оставим) */}
          <div className="grid w-full gap-2 sm:grid-cols-2 xl:w-[520px]">
            {["Иван", "Иван", "Иван", "Иван"].map((who, i) => (
              <div key={i} className="flex items-start gap-2 rounded-xl border p-3">
                <div className="h-8 w-8 rounded-full bg-neutral-200" />
                <div className="min-w-0 text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="truncate font-medium">{who}</div>
                    <span className="rounded-md bg-yellow-100 px-1.5 py-[1px] text-[11px] font-semibold text-yellow-900">1</span>
                  </div>
                  <div className="truncate text-neutral-600">Здравствуйте!</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Избранные (реальные) */}
      <section className="rounded-2xl border bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[28px] font-extrabold leading-tight">
            Избранные{favLoading ? "" : ` (${fav.items.length})`}
          </h2>
          <Link href="/dashboard/favorites" className="rounded-full border px-3 py-1 text-sm hover:bg-neutral-50">
            Все избранные
          </Link>
        </div>

        {favLoading ? (
          <div className="text-sm text-neutral-600">Загрузка избранных…</div>
        ) : fav.items.length === 0 ? (
          <div className="text-sm text-neutral-600">Пока нет избранных проектов.</div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {fav.items.map((p) => (
              <article key={p.id} className="rounded-2xl border p-3">
                <h3 className="mb-1 text-sm font-semibold">{p.title}</h3>
                {p.description && (
                  <p className="mb-2 text-[13px] text-neutral-600 line-clamp-3">{p.description}</p>
                )}

                <div className="mb-2 flex gap-2">
                  {(p.photos?.length ? p.photos : [null, null, null]).slice(0, 3).map((u: string | null, i: number) =>
                    u ? (
                      <Image
                        key={i}
                        src={makeUrl(u)}
                        alt=""
                        width={96}
                        height={64}
                        className="h-16 w-24 rounded-md object-cover"
                      />
                    ) : (
                      <div key={i} className="h-16 w-24 rounded-md bg-neutral-200" />
                    )
                  )}
                </div>

                <div className="mb-2 flex flex-wrap gap-1">
                  {(p.categories ?? []).slice(0, 3).map((c: string, idx: number) => (
                    <span key={`${c}-${idx}`} className="rounded-md bg-neutral-100 px-2 py-[2px] text-[11px]">{c}</span>
                  ))}
                </div>

                <div className="flex items-center justify-between text-[12px] text-neutral-600">
                  <span className="inline-flex items-center gap-1">
                    <span className="rounded-md bg-yellow-100 px-1.5 py-[2px] font-medium text-yellow-900">
                      {fmtKZT(p.budget)}
                    </span>
                  </span>
                  <span>{p.created ? new Date(p.created).toLocaleDateString("ru-RU") : ""}</span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Link
                    href={`/projects/${p.id}`}
                    className="inline-flex h-9 items-center justify-center rounded-lg border text-sm hover:bg-neutral-50"
                  >
                    Открыть
                  </Link>
                  <FavoriteButton
                    id={p.id}
                    kind="project"
                    initial={true}
                    className="h-9 w-full justify-center"
                    invalidate={[["favorites", "projects"]]}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Рекомендуемые проекты + кнопка «в избранное» */}
      <section className="rounded-2xl border bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[28px] font-extrabold leading-tight">Рекомендуемые проекты</h2>
        </div>

        {recLoading ? (
          <div className="text-sm text-neutral-600">Загрузка рекомендаций…</div>
        ) : (rec?.items?.length ?? 0) === 0 ? (
          <div className="text-sm text-neutral-600">Пока нет рекомендаций.</div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {rec!.items!.map((p) => (
              <article key={p.id} className="rounded-2xl border p-3">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold line-clamp-1">{p.title}</h3>
                  <FavoriteButton
                    id={p.id}
                    kind="project"
                    initial={false}
                    size="sm"
                    invalidate={[["favorites", "projects"]]}
                  />
                </div>

                {p.description && (
                  <p className="mb-2 text-[13px] text-neutral-600 line-clamp-3">{p.description}</p>
                )}
                <div className="mb-2 flex gap-2">
                  {(p.photos?.length ? p.photos : [null, null, null]).slice(0, 3).map((u, i) =>
                    u ? (
                      <Image
                        key={i}
                        src={makeUrl(u)}
                        alt=""
                        width={96}
                        height={64}
                        className="h-16 w-24 rounded-md object-cover"
                      />
                    ) : (
                      <div key={i} className="h-16 w-24 rounded-md bg-neutral-200" />
                    )
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {(p.categories ?? []).slice(0, 3).map((c, idx) => (
                    <span key={`${c}-${idx}`} className="rounded-md bg-neutral-100 px-2 py-[2px] text-[11px]">{c}</span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ───────────────────────────────────────────────
// Админ
// ───────────────────────────────────────────────
function AdminHome() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Админ-панель</h1>
      <div className="rounded-2xl border bg-white p-4">
        <div className="font-medium">Скоро: управление пользователями, модерация проектов и жалоб.</div>
      </div>
    </div>
  );
}
