"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Home,
  Wrench,
  Users,
  FolderOpen,
  MessageSquare,
  Bell,
  Globe,
  ChevronDown,
} from "lucide-react";
import { getMe } from "@/lib/me";
import { useAuth } from "@/stores/auth";

// ───────────────────────── helpers
function cx(...cls: Array<string | false | undefined>) {
  return cls.filter(Boolean).join(" ");
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="ml-auto inline-flex min-w-[18px] items-center justify-center rounded-[6px] bg-yellow-400 text-[10px] font-semibold leading-none text-black px-1.5 py-[3px]">
      {children}
    </span>
  );
}

function NavLink({
  href,
  label,
  icon,
  trailing,
  exact = false,
}: {
  href: string;
  label: string;
  icon?: React.ReactNode;
  trailing?: React.ReactNode;
  exact?: boolean; // активен только при точном совпадении пути
}) {
  const pathname = usePathname();

  // для exact=true активен ТОЛЬКО при полном совпадении
  // иначе — активен на самом пути и его дочерних (prefix match)
  const active = exact
    ? pathname === href
    : pathname === href || pathname.startsWith(href + "/");

  return (
    <Link
      href={href}
      className={cx(
        "flex items-center gap-2 rounded-lg px-3 py-2 text-[14px] transition",
        active
          ? "bg-yellow-50 text-neutral-900 shadow-[inset_2px_0_0_#FACC15]"
          : "text-neutral-700 hover:bg-neutral-100"
      )}
    >
      <span className="shrink-0">{icon}</span>
      <span className="truncate">{label}</span>
      {trailing}
    </Link>
  );
}

// ───────────────────────── component
export default function Sidebar() {
  // 0) Стабилизируем первый рендер (SSR == первый клиентский)
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // 1) токен только на клиенте
  const token =
    typeof window !== "undefined"
      ? useAuth.getState().accessToken ||
        (() => {
          try {
            return JSON.parse(localStorage.getItem("auth") || "{}")?.state
              ?.accessToken;
          } catch {
            return undefined;
          }
        })()
      : undefined;

  // 2) берём me из стора и, при наличии токена, дотягиваем из API
  const { me: meFromStore, loading: loadingStore } = useAuth();
  const { data: meFromQuery, isLoading: loadingQuery } = useQuery({
    queryKey: ["me"],
    queryFn: getMe,
    staleTime: 60_000,
    enabled: !!token,
  });

  const me = meFromStore ?? meFromQuery;
  const loading = loadingStore || loadingQuery;

  // 3) до mount считаем гостем, чтобы не было гидрации-мисматча
  const isGuest = mounted ? !me : true;
  const isClient = mounted && me?.role === "CLIENT";
  const isContractor = mounted && me?.role === "CONTRACTOR";

  // 4) стабильные выводимые значения и ссылки
  const displayName = mounted
    ? loading
      ? "Загрузка…"
      : isGuest
      ? "Гость"
      : me?.name?.trim() || me?.email || "—"
    : "Гость";

  const displayRole = mounted ? (isGuest ? "—" : me?.role || "—") : "—";

  // одна «Главная»: гость → "/", авторизованный → "/dashboard"
  const homeHref = mounted && !isGuest ? "/dashboard" : "/";

  return (
    <aside
      className="
      fixed left-0 top-0 z-30 hidden md:flex md:flex-col
      h-screen w-[280px] border-r bg-white p-4
      overflow-y-auto
    "
    >
      {/* Логотип */}
      <div className="mb-5 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-yellow-400">
          <span className="text-lg">⌂</span>
        </div>
        <div className="text-lg font-semibold">Remo</div>
      </div>

      {/* «Вы вошли как» */}
      <div className="mb-4 rounded-xl border bg-neutral-50 p-3">
        <div className="text-[12px] text-neutral-500">Вы вошли как</div>
        <div className="mt-1 text-[14px] font-medium">{displayName}</div>
        <div className="mt-0.5 text-[12px] text-neutral-500">Роль: {displayRole}</div>
      </div>

      {/* Меню */}
      <nav className="space-y-1">
        {/* точная активность для Главной */}
        <NavLink href={homeHref} label="Главная" icon={<Home size={16} />} exact />

        {/* Публичный пункт — только после mount, чтобы не мигал */}
        {mounted && isGuest && (
          <NavLink href="/contractors" label="Исполнители" icon={<Users size={16} />} />
        )}

        {mounted && isClient && (
          <>
            <NavLink href="/dashboard/contractors" label="Исполнители" icon={<Users size={16} />} />
            <NavLink href="/dashboard/projects" label="Мои проекты" icon={<FolderOpen size={16} />} />
          </>
        )}

        {mounted && isContractor && (
          <>
            <NavLink href="/dashboard/contractors" label="Специалисты" icon={<Wrench size={16} />} />
            <NavLink href="/dashboard/recommendations" label="Лента проектов" icon={<FolderOpen size={16} />} />
          </>
        )}
      </nav>

      {/* Чат/уведомления */}
      <div className="mt-4 space-y-1">
        <NavLink
          href={mounted && !isGuest ? "/dashboard/chat" : "/login"}
          label="Чат"
          icon={<MessageSquare size={16} />}
          trailing={<Badge>1</Badge>}
        />
        <NavLink
          href={mounted && !isGuest ? "/dashboard/notifications" : "/login"}
          label="Уведомления"
          icon={<Bell size={16} />}
          trailing={<Badge>2</Badge>}
        />
      </div>

      {/* Низ сайдбара */}
      <div className="mt-auto space-y-3">
        {/* Язык */}
        <button
          type="button"
          className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-[14px] text-neutral-700 hover:bg-neutral-50"
        >
          <span className="inline-flex items-center gap-2">
            <Globe size={16} />
            Рус
          </span>
          <ChevronDown size={16} />
        </button>

        {/* Профиль / Войти */}
        {isGuest ? (
          <Link
            href="/login"
            className="block rounded-xl border p-2 text-center text-[14px] font-medium hover:bg-neutral-50"
          >
            Войти / Зарегистрироваться
          </Link>
        ) : (
          <Link
            href="/dashboard/profile"
            className="flex items-center gap-2 rounded-xl border p-2 hover:bg-neutral-50"
          >
            <div className="h-8 w-8 overflow-hidden rounded-full bg-neutral-200" />
            <div className="min-w-0">
              <div className="truncate text-[14px] font-medium">
                {me?.name?.trim() || me?.email || "—"}
              </div>
              <div className="text-[12px] text-neutral-500">
                {me?.role === "CLIENT"
                  ? "Клиент"
                  : me?.role === "CONTRACTOR"
                  ? "Исполнитель"
                  : "Пользователь"}
              </div>
            </div>
          </Link>
        )}
      </div>
    </aside>
  );
}
