// src/lib/auth-token.ts
import { useAuth } from "@/stores/auth";

export function getAccessTokenSafe(): string | undefined {
  try {
    // 1) Zustand (без хука)
    const state = (useAuth as any)?.getState?.();
    if (state?.accessToken) return state.accessToken;
  } catch {}

  // 2) localStorage (только на клиенте)
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem("auth");
      if (raw) {
        const parsed = JSON.parse(raw);
        return parsed?.state?.accessToken || parsed?.accessToken;
      }
    } catch {}
  }

  return undefined;
}
