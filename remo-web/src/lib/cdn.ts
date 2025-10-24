// src/lib/cdn.ts
import { api } from "@/lib/api";

/** База API (origin) для клиентских ссылок на файлы */
function getApiOrigin(): string {
  // 1) если api.defaults.baseURL абсолютный — берём origin
  const base = (api as any)?.defaults?.baseURL as string | undefined;
  if (base && /^https?:\/\//i.test(base)) return new URL(base).origin;

  // 2) иначе берём из env (нужно выставить NEXT_PUBLIC_API_BASE)
  const env = process.env.NEXT_PUBLIC_API_BASE;
  if (env) return new URL(env).origin;

  // 3) запасной вариант: текущий origin (нежелательно, но без падения)
  return typeof window !== "undefined" ? window.location.origin : "";
}

/** Делает абсолютный URL для файла (если пришёл относительным) */
export function makePublicUrl(u?: string | null): string | undefined {
  if (!u) return undefined;
  if (/^https?:\/\//i.test(u)) return u;      // уже абсолютный
  const origin = getApiOrigin().replace(/\/+$/, "");
  const path = u.startsWith("/") ? u : `/${u}`;
  return `${origin}${path}`;
}
