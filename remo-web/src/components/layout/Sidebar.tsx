// src/components/layout/Sidebar.tsx
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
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
  LogOut,
} from "lucide-react";
import { getMe } from "@/lib/me";
import { useAuth } from "@/stores/auth";
import Image from "next/image";


/* ───────── helpers ───────── */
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
  exact?: boolean;
}) {
  const pathname = usePathname();
  const active = exact
    ? pathname === href
    : pathname === href || pathname.startsWith(href + "/");

  return (
    <Link
      href={href}
      className={cx(
        "flex items-center gap-2 rounded-lg px-3 py-2 text-[14px] transition",
        active
          ? "bg-yellow-50 text-neutral-900 shadow-[inset_2px_0_#FACC15]"
          : "text-neutral-700 hover:bg-neutral-100"
      )}
    >
      <span className="shrink-0">{icon}</span>
      <span className="truncate">{label}</span>
      {trailing}
    </Link>
  );
}

/* ───────── component ───────── */
export default function Sidebar() {
  const router = useRouter();

  // стабилизация SSR/CSR
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // токен (только на клиенте)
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

  // auth store
  const { me: meFromStore, loading: loadingStore, logout } = useAuth();

  // дотягиваем me из API, если есть токен
  const { data: meFromQuery, isLoading: loadingQuery } = useQuery({
    queryKey: ["me"],
    queryFn: getMe,
    staleTime: 60_000,
    enabled: !!token,
  });

  const me = meFromStore ?? meFromQuery;
  const loading = loadingStore || loadingQuery;

  const isGuest = mounted ? !me : true;
  const isClient = mounted && me?.role === "CLIENT";
  const isContractor = mounted && me?.role === "CONTRACTOR";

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

  const handleLogout = () => {
    logout();
    // гарантированно уходим на главную
    if (typeof window !== "undefined") {
      window.location.href = "/";
    } else {
      router.push("/");
    }
  };

  return (
    <aside
      className="
        fixed left-0 top-0 z-30 hidden md:flex md:flex-col
        h-screen w-[280px] border-r bg-white p-4
        overflow-y-auto
      "
    >
      {/* Логотип */}
      <div className="flex w-full justify-center">
        <Link href={homeHref} className="flex items-center gap-2">
          <Image
            src="/img/RemoLogo.svg"   // лежит в /public/img
            alt="Remo"
            width={80}
            height={80}
            priority
            className="h-32 w-32 rounded-lg object-contain"
          />
        </Link>
      </div>

      

      {/* Меню */}
      <nav className="mb-4 space-y-1">
        <NavLink href={homeHref} label="Главная" icon={<Home size={16} />} exact />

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

      <hr></hr>

      {/* Чат/уведомления */}
      <div className="mt-4 space-y-1">
        <NavLink
          href={mounted && !isGuest ? "/dashboard/chat" : "/login"}
          label="Чат"
          icon={<MessageSquare size={16} />}
        />
        {/* <NavLink
          href={mounted && !isGuest ? "/dashboard/notifications" : "/login"}
          label="Уведомления"
          icon={<Bell size={16} />}
        /> */}
      </div>

      {/* Низ сайдбара */}
      <div className="mt-auto space-y-3">
        {/* Язык */}
        {/* <button
          type="button"
          className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-[14px] text-neutral-700 hover:bg-neutral-50"
        >
          <span className="inline-flex items-center gap-2">
            <Globe size={16} />
            Рус
          </span>
          <ChevronDown size={16} />
        </button> */}

        {/* Профиль */}
        {!isGuest ? (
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
        ) : (
          <Link
            href="/login"
            className="block rounded-xl border p-2 text-center text-[14px] font-medium hover:bg-neutral-50"
          >
            Войти / Зарегистрироваться
          </Link>
        )}

        {/* ➜ Кнопка «Выйти» для авторизованных */}
        {!isGuest && (
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-[14px] text-red-600 hover:bg-red-50"
          >
            <LogOut size={16} />
            Выйти
          </button>
        )}
      </div>
    </aside>
  );
}
