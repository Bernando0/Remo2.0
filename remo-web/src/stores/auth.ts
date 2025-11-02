// src/stores/auth.ts
"use client";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { api } from "@/lib/api";

export type Role = "CLIENT" | "CONTRACTOR" | "ADMIN" | undefined;

export type Me = {
  id?: string;
  name?: string;
  email?: string;
  city?: string;       // читаемое имя для UI
  cityId?: string;     // выбранный при регистрации/редактировании
  role?: Role;
  companyName?: string;
  about?: string;
};

type AuthState = {
  accessToken: string | null;
  me: Me | null;
  loading: boolean;
  // actions
  register: (payload: {
    email: string;
    password: string;
    name: string;
    role: "CLIENT" | "CONTRACTOR";
    cityId: string;       
    cityName?: string;    
  }) => Promise<void>;
  login: (payload: { email: string; password: string }) => Promise<void>;
  loadContractor: () => Promise<void>;
  logout: () => void;
};

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      me: null,
      loading: false,

      register: async (payload) => {
        set({ loading: true });
        try {
          // На бэкенд отправляем cityId (string)
          const { data } = await api.post("/api/v1/auth/register", {
            email: payload.email,
            password: payload.password,
            name: payload.name,
            role: payload.role,
            cityId: payload.cityId,
          });

          const token = data?.accessToken ?? data?.token ?? null;
          if (token) set({ accessToken: token });

          try {
            await api.patch("/api/v1/auth/me", { cityId: payload.cityId });
          } catch (e) {
            console.warn("Failed to persist cityId after register", e);
          }

          // Оптимистично сохраняем в стор выбранный город (name/id)
          set({
            me: {
              ...(get().me ?? {}),
              name: payload.name,
              city: payload.cityName,
              cityId: payload.cityId,
              role: payload.role,
            },
          });

          if (payload.role === "CONTRACTOR") {
            await get().loadContractor();
          }
        } finally {
          set({ loading: false });
        }
      },

      login: async (payload) => {
        set({ loading: true });
        try {
          const { data } = await api.post("/api/v1/auth/login", payload);
          const token = data?.accessToken ?? data?.token ?? null;

          const prev = get().me ?? {};
          // Не затираем, если сервер не прислал
          const role = (data?.role as Role) ?? prev.role;
          const city = (data?.city as string | undefined) ?? prev.city;
          const cityId = (data?.cityId as string | undefined) ?? prev.cityId;

          set({
            accessToken: token,
            me: { ...prev, role, city, cityId },
          });

          if (role === "CONTRACTOR") {
            await get().loadContractor();
          }
        } finally {
          set({ loading: false });
        }
      },

      loadContractor: async () => {
        const { accessToken, me } = get();
        if (!accessToken) return;
        if (me?.role !== "CONTRACTOR") return;

        try {
          const { data } = await api.get("/api/v1/contractor-profile/me");
          set({
            me: {
              ...(get().me ?? {}),
              id: data?.id ?? get().me?.id,
              name: data?.companyName ?? get().me?.name ?? "",
              role: "CONTRACTOR",
              companyName: data?.companyName,
              about: data?.about,
            },
          });
        } catch (e: any) {
          if (e?.response?.status !== 404) throw e;
        }
      },

      logout: () => set({ accessToken: null, me: null }),
    }),
    {
      name: "auth",
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => () => {
        queueMicrotask(async () => {
          const s = useAuth.getState();
          if (s.me?.role === "CONTRACTOR" && s.accessToken) {
            try {
              await s.loadContractor();
            } catch {}
          }
        });
      },
      // Храним только токен и me
      partialize: (s) => ({ accessToken: s.accessToken, me: s.me }),
    }
  )
);
