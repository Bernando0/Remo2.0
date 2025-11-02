// src/app/register/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from "@/components/ui/select";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuth } from "@/stores/auth";
import { fetchCities, type City } from "@/lib/cities";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["CLIENT", "CONTRACTOR"]),
  name: z.string().min(2),
  cityId: z.string().min(1), // <-- теперь cityId (string)
});
type FormData = z.infer<typeof schema>;

function cityLabel(c: City) {
  return c.nameRu || c.nameEn || c.nameKk || c.slug || "Город";
}

export default function RegisterPage() {
  const router = useRouter();
  const { register: registerUser, loading } = useAuth();

  const { register, handleSubmit, setValue, watch } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { role: "CLIENT" },
  });

  const [cities, setCities] = useState<City[]>([]);
  const [loadingCities, setLoadingCities] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoadingCities(true);
        const list = await fetchCities({ take: 200, sortBy: "nameRu" });
        if (!alive) return;
        setCities(list);
        if (list.length) {
          setValue("cityId", String(list[0].id), { shouldDirty: false });
        }
      } catch {
        toast.error("Не удалось загрузить список городов");
      } finally {
        setLoadingCities(false);
      }
    })();
    return () => { alive = false; };
  }, [setValue]);

  const onSubmit = async (data: FormData) => {
    try {
      const selected = cities.find(c => String(c.id) === data.cityId);
      await registerUser({
        email: data.email,
        password: data.password,
        name: data.name,
        role: data.role,
        cityId: data.cityId,                // <-- отправляем cityId
        cityName: selected ? cityLabel(selected) : undefined, // оптимистичное имя в store
      });
      toast.success("Аккаунт создан");
      router.replace("/dashboard");
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? "Ошибка регистрации");
    }
  };

  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-semibold mb-4">Регистрация</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        <Input placeholder="Имя" {...register("name")} />
        <div>
          <label className="text-sm mb-1 block">Город</label>
          <Select
            value={watch("cityId") ?? ""}
            onValueChange={(v) => setValue("cityId", v, { shouldDirty: true })}
            disabled={loadingCities}
          >
            <SelectTrigger>
              <SelectValue placeholder={loadingCities ? "Загрузка..." : "Выберите город"} />
            </SelectTrigger>
            <SelectContent>
              {cities.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {cityLabel(c)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Input placeholder="Email" {...register("email")} />
        <Input type="password" placeholder="Пароль" {...register("password")} />
        <div>
          <label className="text-sm mb-1 block">Роль</label>
          <Select value={watch("role")} onValueChange={(v) => setValue("role", v as any)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="CLIENT">Клиент</SelectItem>
              <SelectItem value="CONTRACTOR">Исполнитель</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button disabled={loading} className="w-full">
          {loading ? "Создаём…" : "Создать"}
        </Button>
      </form>
      <p className="text-sm mt-4">
        Уже есть аккаунт? <a className="underline" href="/login">Войти</a>
      </p>
    </main>
  );
}
