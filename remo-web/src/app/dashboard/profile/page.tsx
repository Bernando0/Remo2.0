// app/(dashboard)/profile/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { changePassword, updateProfile } from "@/lib/me";
import {
  getMyContractor,
  listContractorAttachments,
  type Attachment,
  type ContractorProfile,
  makePublicUrl,
} from "@/lib/contractor";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useAuth } from "@/stores/auth";

type Role = "CLIENT" | "CONTRACTOR" | "ADMIN";

export default function ProfilePage() {
  const qc = useQueryClient();
  const router = useRouter();
  const { me } = useAuth();

  const [name, setName] = useState("");
  const [city, setCity] = useState("");

  useEffect(() => {
    if (me) {
      setName(me.name ?? "");
      setCity(me.city ?? "");
    }
  }, [me]);

  // Исполнитель
  const isContractor = (me?.role as Role) === "CONTRACTOR";

  const { data: contractor } = useQuery<ContractorProfile>({
    queryKey: ["contractor", "me"],
    queryFn: getMyContractor,
    enabled: isContractor,
  });

  const { data: portfolio = [] } = useQuery<Attachment[]>({
    queryKey: ["contractor", "me", "attachments"],
    queryFn: listContractorAttachments,
    enabled: isContractor,
  });

  // Итоговый src для аватара (без дополнительных запросов)
  const headerAvatar: string | undefined = useMemo(() => {
    // 1) аватар исполнителя, если есть
    if (contractor?.avatarUrl) return makePublicUrl(contractor.avatarUrl);
    // 2) аватар пользователя
    if (me?.avatarUrl) return makePublicUrl(me.avatarUrl);
    // 3) download эндпоинт (Swagger: GET /api/v1/users/{userId}/avatar/download)
    if (me?.id) {
      const apiBase =
        (process.env.NEXT_PUBLIC_API_URL || "http://185.47.167.143:3005").replace(/\/+$/, "");
      return `${apiBase}/api/v1/users/${me.id}/avatar/download`;
    }
    return undefined;
  }, [contractor?.avatarUrl, me?.avatarUrl, me?.id]);

  const avatarName = contractor?.companyName || me?.name || "Пользователь";

  // Обновление персональных данных
  const updMut = useMutation({
    mutationFn: () => updateProfile({ name, city }),
    onSuccess: () => {
      toast.success("Профиль обновлён");
      qc.invalidateQueries({ queryKey: ["me"] });
      if (isContractor) qc.invalidateQueries({ queryKey: ["contractor", "me"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? "Ошибка"),
  });

  // Смена пароля
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const passMut = useMutation({
    mutationFn: () => changePassword({ oldPassword: oldPass, newPassword: newPass }),
    onSuccess: () => {
      toast.success("Пароль изменён");
      setOldPass("");
      setNewPass("");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? "Ошибка"),
  });

  if (!me) return <div className="p-6">Загрузка…</div>;

  return (
    <div className="space-y-10">
      {/* Шапка профиля (аватар только для просмотра) */}
      <section className="rounded-2xl border bg-white p-5 flex items-center gap-4">
        <div className="h-16 w-16 rounded-2xl overflow-hidden border bg-neutral-100 shrink-0">
          {headerAvatar ? (
            <img src={headerAvatar} alt="avatar" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full grid place-items-center text-neutral-400">🙂</div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-semibold truncate">{avatarName}</h1>
          <div className="text-sm text-neutral-600 truncate">
            {me.city || "Город не указан"}
          </div>
        </div>

        {/* Аватар редактируется на страницах "редактирования профиля" */}
        {isContractor && (
          <Button onClick={() => router.push("/dashboard/contractor/edit")}>
            Редактировать профиль
          </Button>
        )}
        {/* Если у клиента есть своя страница редактирования – раскомментируй: */}
        {/* {!isContractor && (
          <Button onClick={() => router.push("/dashboard/profile/edit")}>
            Редактировать профиль
          </Button>
        )} */}
      </section>

      {/* О себе (если роль CONTRACTOR) */}
      {isContractor && contractor?.about && (
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="font-medium mb-3">О себе</h2>
          <p className="text-sm text-neutral-700 whitespace-pre-wrap">{contractor.about}</p>
        </section>
      )}

      {/* Категории исполнителя (если роль CONTRACTOR) */}
      {isContractor && (
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="font-medium mb-3">Категории</h2>
          <div className="text-sm">
            {contractor?.categories?.length ? (
              <div className="flex flex-wrap gap-2">
                {contractor.categories.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center px-3 py-1 rounded-full border bg-white"
                  >
                    {c.name}
                  </span>
                ))}
              </div>
            ) : contractor?.categoryIds?.length ? (
              <div className="text-neutral-600">
                Категории: {contractor.categoryIds.length} шт. (без названий)
              </div>
            ) : (
              <div className="text-neutral-500">Категории не указаны</div>
            )}
          </div>
        </section>
      )}

      {/* Портфолио исполнителя */}
      {isContractor && (
        <section className="rounded-2xl border bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-medium">Портфолио</h2>
          </div>
          {portfolio.length ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {portfolio.map((a) => (
                <figure key={a.id}>
                  <img
                    src={makePublicUrl(a.url)}
                    alt={a.filename}
                    className="h-40 w-full object-cover rounded-lg border"
                  />
                </figure>
              ))}
            </div>
          ) : (
            <div className="text-sm text-neutral-500">Фото пока нет.</div>
          )}
        </section>
      )}

      {/* Личные данные */}
      <section className="space-y-8">
        <div>
          <h2 className="text-xl font-semibold mb-4">Личные данные</h2>
          <div className="rounded-2xl border bg-white p-4 space-y-3 max-w-lg">
            <label className="block">
              <div className="text-sm text-neutral-600 mb-1">Имя</div>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ваше имя" />
            </label>
            <label className="block">
              <div className="text-sm text-neutral-600 mb-1">Город</div>
              <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Алматы" />
            </label>
            <Button onClick={() => updMut.mutate()} disabled={updMut.isPending}>
              {updMut.isPending ? "Сохраняем…" : "Сохранить"}
            </Button>
          </div>
        </div>

        {/* Смена пароля */}
        <div>
          <h2 className="text-xl font-semibold mb-4">Смена пароля</h2>
          <div className="rounded-2xl border bg-white p-4 space-y-3 max-w-lg">
            <label className="block">
              <div className="text-sm text-neutral-600 mb-1">Старый пароль</div>
              <Input type="password" value={oldPass} onChange={(e) => setOldPass(e.target.value)} />
            </label>
            <label className="block">
              <div className="text-sm text-neutral-600 mb-1">Новый пароль</div>
              <Input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} />
            </label>
            <Button
              onClick={() => passMut.mutate()}
              disabled={passMut.isPending || !oldPass || !newPass}
            >
              {passMut.isPending ? "Обновляем…" : "Изменить пароль"}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}