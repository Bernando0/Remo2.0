// src/lib/token.ts
export function getAuthToken(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    // если у тебя Zustand-стор хранит токен в localStorage (auth.state.accessToken)
    const raw = localStorage.getItem("auth");
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    return parsed?.state?.accessToken || parsed?.accessToken;
  } catch {
    return undefined;
  }
}
