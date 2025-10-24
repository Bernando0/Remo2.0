"use client";

import Link from "next/link";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { getMe } from "@/lib/me";
import { fetchRecommendedProjectsForMe } from "@/lib/recommendations";

// формат "до 900 000 ₸"
const fmtKZT = (n?: number | null) =>
  typeof n === "number" ? `${n.toLocaleString("ru-KZ")} ₸` : "—";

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
// Клиент (как было)
// ───────────────────────────────────────────────
function ClientHome() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Мой кабинет</h1>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border bg-white p-4">
          <div className="font-medium mb-1">Быстрые действия</div>
          <div className="text-sm text-neutral-600 mb-3">
            Создайте проект и получите отклики от исполнителей.
          </div>
          <Link href="/projects/new" className="inline-flex items-center px-4 h-10 rounded-lg bg-black text-white">
            Создать проект
          </Link>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <div className="font-medium mb-1">Мои проекты</div>
          <div className="text-sm text-neutral-600 mb-3">
            Управляйте проектами, редактируйте, добавляйте фото.
          </div>
          <Link href="/dashboard/projects" className="underline">Перейти в «Мои проекты»</Link>
        </div>
      </div>
    </div>
  );
}

// ───────────────────────────────────────────────
// Подрядчик: useQuery для рекомендаций ТУТ (топ уровня компонента)
// ───────────────────────────────────────────────
function ContractorHome({ me }: { me: any }) {
  const { data: rec, isLoading: recLoading } = useQuery({
    queryKey: ["rec-projects", { city: me?.city }],
    queryFn: () => fetchRecommendedProjectsForMe({ city: me?.city ?? undefined, take: 8 }),
    staleTime: 60_000,
  });

  // Хардкод избранных
  const favorites = [
    {
      id: 1,
      title: "ОФИС ПОД АРЕНДУ 45 М²",
      desc: "Нужно обновить электрику, сделать ровный потолок и покрытие под ламинат.",
      chips: ["ЭЛЕКТРИКА", "ПОЛЫ", "+5"],
      budget: 900_000,
      ago: "3 дня назад",
      cta: "Клиент ответил",
    },
    {
      id: 2,
      title: "ОФИС ПОД АРЕНДУ 45 М²",
      desc: "Нужно обновить электрику, сделать ровный потолок и покрытие под ламинат.",
      chips: ["ЭЛЕКТРИКА", "ПОЛЫ", "+5"],
      budget: 900_000,
      ago: "3 дня назад",
      cta: "Отклик отправлен",
    },
    {
      id: 3,
      title: "ОФИС ПОД АРЕНДУ 45 М²",
      desc: "Нужно обновить электрику, сделать ровный потолок и покрытие под ламинат.",
      chips: ["ЭЛЕКТРИКА", "ПОЛЫ", "+5"],
      budget: 900_000,
      ago: "3 дня назад",
      cta: "Отклик отправлен",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Приветствие + сообщения */}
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

            <div className="mt-3 inline-flex items-start gap-3 rounded-xl border bg-neutral-50 p-3">
              <div className="h-16 w-16 overflow-hidden rounded-lg bg-neutral-200">
                {me.avatarUrl ? (
                  <Image src={makeUrl(me.avatarUrl)} alt="avatar" width={48} height={48} className="object-cover" />
                ) : null}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold uppercase">{me.name || "ВИКТОР"}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  <span className="rounded-md bg-neutral-100 px-2 py-[2px] text-[11px]">ОТДЕЛКА</span>
                  <span className="rounded-md bg-neutral-100 px-2 py-[2px] text-[11px]">САНТЕХНИКА</span>
                  <span className="rounded-md bg-neutral-100 px-2 py-[2px] text-[11px]">+5</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-[12px]">
                  <span className="inline-flex items-center gap-1">
                    <span className="rounded-md bg-yellow-100 px-1.5 py-[2px] font-semibold text-yellow-900">4.8</span>
                    Рейтинг
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="rounded-md bg-neutral-100 px-1.5 py-[2px] font-semibold">{me.completedProjects ?? 12}</span>
                    Завершённых проектов
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="rounded-md bg-neutral-100 px-1.5 py-[2px] font-semibold">{me.reviewsCount ?? 27}</span>
                    Отзывов
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Право — сообщения (заглушки) */}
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

      {/* Избранные (хардкод) */}
      <section className="rounded-2xl border bg-white p-4">
        <div className="mb-3">
          <h2 className="text-[28px] font-extrabold leading-tight">Избранные (3)</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {favorites.map((j) => (
            <article key={j.id} className="rounded-2xl border p-3">
              <h3 className="mb-1 text-sm font-semibold">{j.title}</h3>
              <p className="mb-2 text-[13px] text-neutral-600">{j.desc}</p>
              <div className="mb-2 flex gap-2">
                <div className="h-16 w-24 rounded-md bg-neutral-200" />
                <div className="h-16 w-24 rounded-md bg-neutral-200" />
                <div className="h-16 w-24 rounded-md bg-neutral-200" />
              </div>
              <div className="mb-2 flex flex-wrap gap-1">
                {j.chips.map((chip) => (
                  <span key={chip} className="rounded-md bg-neutral-100 px-2 py-[2px] text-[11px]">
                    {chip}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between text-[12px] text-neutral-600">
                <span className="inline-flex items-center gap-1">
                  <span className="rounded-md bg-yellow-100 px-1.5 py-[2px] font-medium text-yellow-900">
                    {fmtKZT(j.budget)}
                  </span>
                </span>
                <span>{j.ago}</span>
              </div>
              <button className="mt-3 h-9 w-full rounded-lg bg-black text-sm font-medium text-white hover:bg-neutral-900">
                {j.cta}
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* Рекомендуемые проекты */}
      <section className="rounded-2xl border bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[28px] font-extrabold leading-tight">Рекомендуемые проекты</h2>
          <Link href="/dashboard/recommendations" className="rounded-full border px-3 py-1 text-sm hover:bg-neutral-50">
            Больше
          </Link>
        </div>

        {recLoading ? (
          <div className="text-sm text-neutral-600">Загрузка рекомендаций…</div>
        ) : (rec?.items?.length ?? 0) === 0 ? (
          <div className="text-sm text-neutral-600">Пока нет рекомендаций.</div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {rec!.items!.map((p) => (
              <article key={p.id} className="rounded-2xl border p-3">
                <h3 className="mb-1 text-sm font-semibold">{p.title}</h3>
                <p className="mb-2 text-[13px] text-neutral-600 line-clamp-3">{p.description}</p>
                <div className="mb-2 flex gap-2">
                  {(p.photos?.length ? p.photos : [null, null, null]).slice(0, 3).map((u, i) =>
                    u ? (
                      <Image key={i} src={u} alt="" width={96} height={64} className="h-16 w-24 rounded-md object-cover" />
                    ) : (
                      <div key={i} className="h-16 w-24 rounded-md bg-neutral-200" />
                    )
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {(p.categories ?? []).slice(0, 3).map((c) => (
                    <span key={c} className="rounded-md bg-neutral-100 px-2 py-[2px] text-[11px]">{c}</span>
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

// если аватар приходит относительным путём — склеиваем
const makeUrl = (u?: string | null) =>
  !u ? "" : /^https?:\/\//i.test(u) ? u : `${process.env.NEXT_PUBLIC_FILES_BASE_URL || ""}${u}`;
