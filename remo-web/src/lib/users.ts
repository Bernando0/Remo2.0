// src/lib/users.ts
import { api } from "@/lib/api";

// загрузка файла (multipart)
export async function uploadMyAvatar(file: File) {
  const fd = new FormData();
  fd.append("file", file);
  await api.post("/api/v1/users/me/avatar", fd, {
    headers: { "Content-Type": "multipart/form-data" },
  });
}

// установка по URL (по желанию)
export async function setMyAvatarByUrl(avatarUrl: string) {
  await api.post("/api/v1/users/me/avatar-url", { avatarUrl });
}

// удаление (по желанию)
export async function deleteMyAvatar() {
  await api.delete("/api/v1/users/me/avatar");
}
