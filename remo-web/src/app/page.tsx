// src/app/page.tsx
import Link from "next/link";

const categories = [
  { name: "Отделочные работы" },
  { name: "Электрика" },
  { name: "Сантехника" },
  { name: "Полы и плитка" },
  { name: "Двери и окна" },
  { name: "Мебель и сборка" },
  { name: "Строительные работы" },
  { name: "Дизайн и визуализация" },
];

const recommended = [
  { id: "c1", name: "АНДРЕЙ", rating: 4.8, tags: ["отделка", "сантехника", "+5"] },
  { id: "c2", name: "БЕКИБЕК", rating: 4.8, tags: ["освещение", "электрик", "+3"] },
  { id: "c3", name: "ТИМУР", rating: 4.7, tags: ["мебель", "сборка кухонь", "+4"] },
  { id: "c4", name: "АНДРЕОХАН", rating: 4.7, tags: ["сантехника", "электрика", "+2"] },
];

const jobs = new Array(4).fill(0).map((_, i) => ({
  id: `p${i + 1}`,
  title: "ОФИС ПОД АРЕНДУ 45 М²",
  desc: "Нужно обновить электрику, сделать ровный потолок и покрытие под ламинат.",
  price: "до 900 000 ₸",
  when: "3 дня назад",
  tags: ["электрика", "полы", "+5"],
}));

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-10">
      {/* Услуги */}
      <section>
        <div className="flex items-center justify-between">
          <h1 className="text-2xl md:text-3xl font-bold">Услуги</h1>
          <Link href="/services" className="text-sm rounded-lg border px-3 py-1.5 hover:bg-neutral-50">
            Все
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8 gap-3">
          {categories.map((c) => (
            <Link
              key={c.name}
              href={`/search?category=${encodeURIComponent(c.name)}`}
              className="rounded-2xl border bg-white p-4 hover:shadow-sm transition"
            >
              <div className="text-2xl">{c.icon}</div>
              <div className="mt-3 text-sm font-medium">{c.name}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* Рекомендуемые исполнители */}
      <section>
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Рекомендуемые исполнители</h2>
          <Link href="/contractors" className="text-sm rounded-lg border px-3 py-1.5 hover:bg-neutral-50">
            Больше
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {recommended.map((r) => (
            <div key={r.id} className="rounded-2xl border bg-white p-4 hover:shadow-sm transition">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-neutral-200" />
                <div>
                  <div className="font-semibold">{r.name}</div>
                  <div className="text-xs text-neutral-500">{Math.round(r.rating * 10) / 10} ★</div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {r.tags.map((t) => (
                  <span key={t} className="rounded-full bg-neutral-900 text-white text-[11px] px-2 py-1">
                    {t.toUpperCase()}
                  </span>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <Link
                  href={`/contractors/${r.id}`}
                  className="rounded-lg border px-3 py-1.5 text-sm hover:bg-neutral-50"
                >
                  Профиль
                </Link>
                <Link
                  href={`/contractors/${r.id}?contact=1`}
                  className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm text-white hover:opacity-90"
                >
                  Связаться
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Найти работу */}
      <section>
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Найти работу</h2>
          <Link href="/jobs" className="text-sm rounded-lg border px-3 py-1.5 hover:bg-neutral-50">
            Больше
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {jobs.map((p) => (
            <div key={p.id} className="rounded-2xl border bg-white p-4 hover:shadow-sm transition">
              <div className="font-semibold">{p.title}</div>
              <p className="mt-2 text-sm text-neutral-600">{p.desc}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {p.tags.map((t) => (
                  <span key={t} className="rounded-full bg-neutral-100 text-[11px] px-2 py-1">
                    {t.toUpperCase()}
                  </span>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-neutral-500">
                <span>{p.price}</span>
                <span>{p.when}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="pb-6">
        <h2 className="text-2xl font-bold">FAQ</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {[
            ["Как создать проект?", "Перейдите в «Создать проект» и заполните короткую форму — это займёт 2–3 минуты."],
            ["Как связаться с исполнителем?", "Откройте профиль исполнителя или карточку проекта и нажмите «Связаться»."],
            ["Сколько это стоит?", "Создание проекта — бесплатно. Оплата — по договорённости с исполнителем."],
            ["Как работает рейтинг?", "Рейтинг формируется по подтверждённым отзывам и качеству коммуникации."],
          ].map(([q, a]) => (
            <div key={q} className="rounded-2xl border bg-white p-4">
              <div className="font-medium">{q}</div>
              <div className="mt-1 text-sm text-neutral-600">{a}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
