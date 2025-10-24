"use client";

import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  getMyAvatar,
  uploadMyAvatar,
  setMyAvatarByUrl,
  deleteMyAvatar,
} from "@/lib/users";

/**
 * Компактный пикер «лого/аватар».
 * Показывает текущее изображение, по клику открывает file-picker.
 * Есть кнопка «удалить» (крестик).
 */
export default function LogoPicker({
  size = 96,
  rounded = "rounded-2xl",
}: {
  size?: number;
  rounded?: string; // rounded-full / rounded-xl / rounded-2xl
}) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const { data: avatar } = useQuery({
    queryKey: ["me", "avatar"],
    queryFn: getMyAvatar,
  });

  const upMut = useMutation({
    mutationFn: async (file: File) => {
      if (!file) return;
      await uploadMyAvatar(file);
    },
    onSuccess: () => {
      toast.success("Логотип обновлён");
      qc.invalidateQueries({ queryKey: ["me", "avatar"] });
      qc.invalidateQueries({ queryKey: ["me"] });
      qc.invalidateQueries({ queryKey: ["contractor", "me"] });
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message ?? "Не удалось загрузить логотип"),
  });

  const delMut = useMutation({
    mutationFn: deleteMyAvatar,
    onSuccess: () => {
      toast.success("Логотип удалён");
      qc.invalidateQueries({ queryKey: ["me", "avatar"] });
      qc.invalidateQueries({ queryKey: ["me"] });
      qc.invalidateQueries({ queryKey: ["contractor", "me"] });
    },
    onError: () => toast.error("Не удалось удалить логотип"),
  });

  const onPickClick = () => fileRef.current?.click();

  const onChangeFile: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    const f = e.target.files?.[0];
    if (f) upMut.mutate(f);
    // очищаем, чтобы можно было выбрать тот же файл повторно
    e.currentTarget.value = "";
  };

  const s = { width: size, height: size };

  return (
    <div className="relative group" style={s}>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onChangeFile}
      />

      <button
        type="button"
        onClick={onPickClick}
        className={`border bg-neutral-50 ${rounded} w-full h-full overflow-hidden relative`}
        aria-label="Изменить логотип"
      >
        {avatar?.url ? (
          <img
            src={avatar.url}
            alt="logo"
            className="w-full h-full object-cover"
            draggable={false}
          />
        ) : (
          <div className="w-full h-full grid place-items-center text-neutral-400 text-sm">
            Лого
          </div>
        )}

        {/* затемнение при наведении */}
        <div className="absolute inset-0 hidden group-hover:flex items-center justify-center bg-black/30 text-white text-xs">
          Нажмите, чтобы выбрать
        </div>
      </button>

      {/* Кнопка удаления */}
      {avatar?.url && (
        <button
          type="button"
          onClick={() => delMut.mutate()}
          className="absolute -top-2 -right-2 h-7 w-7 rounded-full bg-white border shadow grid place-items-center text-xs"
          title="Удалить логотип"
          aria-label="Удалить логотип"
        >
          ✕
        </button>
      )}
    </div>
  );
}
