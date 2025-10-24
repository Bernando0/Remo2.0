// src/lib/api.ts
import axios from "axios";
import { useAuth } from "@/stores/auth";

// Нормализуем базовый URL из .env, с запасным дефолтом
const baseURL = (process.env.NEXT_PUBLIC_API_URL || "http://185.47.167.143:3005").replace(/\/+$/, "");

export const api = axios.create({
  baseURL,
  withCredentials: false,
  headers: { "Content-Type": "application/json" },
});

// Достаём токен: сперва из Zustand, если нет — пробуем из localStorage
api.interceptors.request.use(
  (config) => {
    let token: string | undefined;

    // 1) Пытаемся взять из Zustand (без вызова хука)
    try {
      const state = useAuth.getState?.();
      token = state?.accessToken || token;
    } catch {
      // ignore
    }

    // 2) Фоллбэк: берём из localStorage (если мы на клиенте)
    if (!token && typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("auth");
        if (raw) {
          const parsed = JSON.parse(raw);
          // поддерживаем обе возможные структуры
          token = parsed?.state?.accessToken || parsed?.accessToken;
        }
      } catch (e) {
        console.error("Failed to parse auth from localStorage:", e);
      }
    }

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Авто-логаут/очистка при 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      // 1) Чистим localStorage (если есть доступ к window)
      if (typeof window !== "undefined") {
        try {
          localStorage.removeItem("auth");
        } catch {}
      }

      // 2) Пытаемся вызвать logout() из Zustand
      try {
        useAuth.getState?.().logout?.();
      } catch {}

      // 3) Редиректим на /login (только на клиенте)
      if (typeof window !== "undefined") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);
