// src/lib/me.ts
"use client";

import { api } from "@/lib/api";
import { useAuth } from "@/stores/auth";

export type Me = {
  id?: string;
  name?: string;
  city?: string;
  cityId?: string; 
  role?: "CLIENT" | "CONTRACTOR" | "ADMIN";
  companyName?: string;
  about?: string;
  avatarUrl?: string;
};

export type Avatar = { url: string };

/**
 * Текущий аватар пользователя.
 * Берём из /api/v1/auth/me (avatarUrl), потому что GET /users/me/avatar-url в Swagger НЕТ.
 */
export async function getMyAvatar(): Promise<Avatar | null> {
  try {
    const { data } = await api.get("/api/v1/auth/me");
    const url = data?.avatarUrl as string | undefined;
    return url ? { url } : null;
  } catch {
    return null;
  }
}

/** Загрузка аватара файлом (multipart/form-data) */
export async function uploadMyAvatar(file: File): Promise<void> {
  const form = new FormData();
  form.append("file", file);
  await api.post("/api/v1/users/me/avatar", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
}

/** Установка аватара по внешнему URL */
export async function setMyAvatarUrl(avatarUrl: string): Promise<void> {
  await api.post("/api/v1/users/me/avatar-url", { avatarUrl });
}

/** Удаление аватара */
export async function deleteMyAvatar(): Promise<void> {
  await api.delete("/api/v1/users/me/avatar");
}

/**
 * Универсальный getMe.
 * ВАЖНО: не затираем значения из стора, если сервер не прислал поле (null/undefined).
 */
export async function getMe(): Promise<Me> {
  const state = useAuth.getState();
  const known = state.me;

  const { data } = await api.get("/api/v1/auth/me");
  const base: Me = {
    id: data?.id ?? known?.id,
    name: data?.name ?? known?.name,
    city: data?.city ?? known?.city,
    cityId: data?.cityId ?? known?.cityId, // ← сохраняем cityId из стора, если сервер его не дал
    role: data?.role ?? known?.role,
    avatarUrl: data?.avatarUrl ?? known?.avatarUrl,
  };

  // Если пользователь — подрядчик, можно подтянуть доп. профиль
  if (base.role === "CONTRACTOR") {
    try {
      const prof = await api.get("/api/v1/contractor-profile/me");
      base.companyName = prof.data?.companyName ?? base.companyName;
      base.about = prof.data?.about ?? base.about;
    } catch {
      // проглатываем — не критично для me()
    }
  }

  useAuth.setState({ me: base });
  return base;
}

/** Обновление базовых данных пользователя */
export async function updateProfile(payload: {
  name?: string;
  cityId?: string | number; // ← используем cityId (принимаем string/number)
  city?: string;            // фолбэк на случай, если API принимает строку
}) {
  const { data } = await api.patch("/api/v1/auth/me", payload);
  return data;
}

/** Смена пароля */
export async function changePassword(payload: { oldPassword: string; newPassword: string }) {
  const { data } = await api.post("/api/v1/auth/change-password", payload);
  return data;
}
