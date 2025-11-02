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
import { fetchCities, type City } from "@/lib/cities";
import { fetchServices, type Service } from "@/lib/services";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

import {
  Paintbrush,
  Hammer,
  Wrench,
  Briefcase,
  ToolCase,
  Image as Img,
} from "lucide-react";

type Role = "CLIENT" | "CONTRACTOR" | "ADMIN";
type Group = {
  service: { id: string; name: string; slug?: string };
  categories: Array<{ id: string; name: string }>;
};

function cityLabel(c?: City) {
  return c?.nameRu || c?.nameEn || c?.nameKk || c?.slug || "Город";
}

function ServiceIcon({ slug, name }: { slug?: string; name: string }) {
  const s = (slug || name).toLowerCase();
  if (s.includes("отдел") || s.includes("покра") || s.includes("шпак"))
    return <Paintbrush className="h-5 w-5" />;
  if (s.includes("столяр") || s.includes("монтаж") || s.includes("перегород"))
    return <Hammer className="h-5 w-5" />;
  if (s.includes("сантех") || s.includes("тех"))
    return <Wrench className="h-5 w-5" />;
  if (s.includes("окн") || s.includes("двер"))
    return <ToolCase className="h-5 w-5" />;
  if (s.includes("обои")) return <Img className="h-5 w-5" />;
  return <Briefcase className="h-5 w-5" />;
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-neutral-800 bg-white">
      {children}
    </span>
  );
}

export default function ProfilePage() {
  const qc = useQueryClient();
  const router = useRouter();
  const { me } = useAuth();

  const [name, setName] = useState("");
  const [cityId, setCityId] = useState<string | null>(null);
  const [cities, setCities] = useState<City[]>([]);
  const [citiesLoading, setCitiesLoading] = useState(false);

  useEffect(() => {
    if (me) {
      setName(me.name ?? "");
      setCityId(me.cityId ?? null);
    }
  }, [me]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setCitiesLoading(true);
        const list = await fetchCities({ take: 200, sortBy: "nameRu" });
        if (!alive) return;
        setCities(list);

        if (!me?.cityId && me?.city) {
          const found = list.find(
            (c) =>
              c.nameRu === me.city ||
              c.nameEn === me.city ||
              c.nameKk === me.city ||
              c.slug === me.city
          );
          if (found) setCityId(String(found.id));
        }
      } catch {
        toast.error("Не удалось загрузить список городов");
      } finally {
        setCitiesLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [me?.city, me?.cityId]);

  const cityMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of cities) map.set(String(c.id), cityLabel(c));
    return map;
  }, [cities]);

  const headerCityName = useMemo(() => {
    const id = cityId ?? me?.cityId ?? null;
    if (id) {
      const fromMap = cityMap.get(String(id));
      if (fromMap) return fromMap;
      return citiesLoading ? "Загрузка…" : me?.city ?? "Город не указан";
    }
    return me?.city ?? (citiesLoading ? "Загрузка…" : "Город не указан");
  }, [cityId, me?.cityId, me?.city, cityMap, citiesLoading]);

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

  const { data: allServices = [] } = useQuery<Service[]>({
    queryKey: ["services"],
    queryFn: () => fetchServices({ active: true }),
    enabled: isContractor,
    staleTime: 5 * 60_000,
  });

  // исправленная группировка услуг (работает с selectedCategories без id)
  const serviceGroups = useMemo(() => {
    if (!contractor) return [];

    if (Array.isArray(contractor.services) && contractor.services.length) {
      return contractor.services.map((svc) => {
        const serviceName =
          svc.service?.name ||
          allServices.find((s) => s.id === svc.serviceId)?.name ||
          "Услуга";

        const categories: Array<{ id: string; name: string }> = [];

        if (Array.isArray(svc.selectedCategories)) {
          for (const sc of svc.selectedCategories) {
            const catName = sc?.category?.name;
            if (catName)
              categories.push({ id: catName, name: catName });
          }
        }

        if (Array.isArray(svc.categories)) {
          for (const cat of svc.categories) {
            const catName = cat?.name;
            if (catName && !categories.some((c) => c.name === catName))
              categories.push({ id: catName, name: catName });
          }
        }

        if (
          Array.isArray(svc.categoryIds) &&
          svc.categoryIds.length &&
          allServices.length
        ) {
          const matchedCats =
            allServices
              .flatMap((s) => s.categories ?? [])
              .filter((c) => svc.categoryIds.includes(c.id)) ?? [];
          matchedCats.forEach((mc) => {
            if (mc.name && !categories.some((c) => c.name === mc.name))
              categories.push({ id: mc.id, name: mc.name });
          });
        }

        return {
          service: { id: svc.serviceId, name: serviceName },
          categories,
        };
      });
    }

    if (
      Array.isArray(contractor.categoryIds) &&
      contractor.categoryIds.length &&
      allServices.length
    ) {
      const ids = contractor.categoryIds;
      const groups: Array<{
        service: Service;
        categories: Array<{ id: string; name: string }>;
      }> = [];
      allServices.forEach((svc) => {
        const cats = (svc.categories || []).filter((cat) =>
          ids.includes(cat.id)
        );
        if (cats.length) groups.push({ service: svc, categories: cats });
      });
      return groups;
    }

    return [];
  }, [contractor, allServices]);

  const headerAvatar: string | undefined = useMemo(() => {
    if (contractor?.avatarUrl) return makePublicUrl(contractor.avatarUrl);
    if (me?.avatarUrl) return makePublicUrl(me.avatarUrl);
    if (me?.id) {
      const apiBase = (
        process.env.NEXT_PUBLIC_API_URL || "http://185.47.167.143:3005"
      ).replace(/\/+$/, "");
      return `${apiBase}/api/v1/users/${me.id}/avatar/download`;
    }
    return undefined;
  }, [contractor?.avatarUrl, me?.avatarUrl, me?.id]);

  const avatarName = contractor?.companyName || me?.name || "Пользователь";

  const updMut = useMutation({
    mutationFn: () => updateProfile({ name, cityId: cityId ?? undefined }),
    onSuccess: () => {
      toast.success("Профиль обновлён");
      qc.invalidateQueries({ queryKey: ["me"] });
      if (isContractor) qc.invalidateQueries({ queryKey: ["contractor", "me"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? "Ошибка"),
  });

  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const passMut = useMutation({
    mutationFn: () =>
      changePassword({ oldPassword: oldPass, newPassword: newPass }),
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
      {/* Шапка профиля */}
      <section className="rounded-2xl border bg-white p-5 flex items-center gap-4">
        <div className="h-16 w-16 rounded-2xl overflow-hidden border bg-neutral-100 shrink-0">
          {headerAvatar ? (
            <img
              src={headerAvatar}
              alt="avatar"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full grid place-items-center text-neutral-400">
              🙂
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-semibold truncate">{avatarName}</h1>
          <div className="text-sm text-neutral-600 truncate">
            {headerCityName}
          </div>
        </div>

        {isContractor && (
          <Button onClick={() => router.push("/dashboard/contractor/edit")}>
            Редактировать профиль
          </Button>
        )}
      </section>

      {/* О себе */}
      {isContractor && contractor?.about && (
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="font-medium mb-3">О себе</h2>
          <p className="text-sm text-neutral-700 whitespace-pre-wrap">
            {contractor.about}
          </p>
        </section>
      )}

      {/* Услуги */}
      {isContractor && (
        <section className="rounded-3xl border bg-white p-6 shadow-sm">
          <h2 className="text-3xl font-semibold mb-6">Услуги</h2>
          {serviceGroups.length > 0 ? (
            <div className="grid gap-10 md:grid-cols-2">
              {serviceGroups.map((group: Group) => (
                <div key={group.service.id}>
                  <div className="mb-4 flex items-center gap-3">
                    <span className="grid h-8 w-8 place-items-center rounded-xl border bg-white">
                      <ServiceIcon
                        slug={(group.service as any).slug}
                        name={group.service.name}
                      />
                    </span>
                    <h3 className="text-xl font-medium">
                      {group.service.name}
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {group.categories
                      .slice()
                      .sort((a, b) =>
                        a.name.localeCompare(b.name, "ru")
                      )
                      .map((cat) => (
                        <Chip key={cat.id}>{cat.name}</Chip>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm text-neutral-500">Услуги не указаны</div>
          )}
        </section>
      )}

      {/* Портфолио */}
      {isContractor && (
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="font-medium mb-3">Портфолио</h2>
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
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ваше имя"
              />
            </label>
            <label className="block">
              <div className="text-sm text-neutral-600 mb-1">Город</div>
              <Select
                value={cityId ?? ""}
                onValueChange={(v) => setCityId(v)}
                disabled={citiesLoading}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={citiesLoading ? "Загрузка..." : "Выберите город"}
                  />
                </SelectTrigger>
                <SelectContent>
                  {cities.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {cityLabel(c)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
              <Input
                type="password"
                value={oldPass}
                onChange={(e) => setOldPass(e.target.value)}
              />
            </label>
            <label className="block">
              <div className="text-sm text-neutral-600 mb-1">Новый пароль</div>
              <Input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
              />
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
