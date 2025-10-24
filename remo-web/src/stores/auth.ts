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
  city?: string;
  role?: Role;
  companyName?: string;
  about?: string;
};

type AuthState = {
  accessToken: string | null;
  me: Me | null;
  loading: boolean;
  // actions
  register: (payload: { email: string; password: string; name: string; city: string; role: "CLIENT" | "CONTRACTOR" }) => Promise<void>;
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
          const { data } = await api.post("/api/v1/auth/register", payload);
          const token = data.accessToken ?? data.token;
          
          console.log("✅ Register successful, token:", token); // DEBUG
          
          set({ accessToken: token });

          set({
            me: {
              name: payload.name,
              city: payload.city,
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
          const token = data.accessToken ?? data.token;
          const role = (data.role as Role) || get().me?.role;
          set({ accessToken: token, me: role ? { ...(get().me ?? {}), role } : get().me });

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
              id: data?.id,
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
            try { await s.loadContractor(); } catch {}
          }
        });
      },
      partialize: (s) => ({ accessToken: s.accessToken, me: s.me }),
    }
  )
);