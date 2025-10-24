// src/lib/recommendations.ts
import { api } from "@/lib/api";

export type RecContractor = {
  id: string;
  name?: string | null;
  about?: string | null;
  city?: string | null;
  rating?: number | null;
  avatarUrl?: string | null;
  categories?: string[];
  photos?: string[]; // публичные URL для превью (до 3 шт)
};

export type RecProject = {
  id: string;
  title?: string | null;
  city?: string | null;
  budget?: number | null;
  description?: string | null;
  categories?: string[];
  photos?: string[]; // публичные URL для превью (до 3 шт)
  customerId?: string | null;
};

const makePublicUrl = (u?: string | null) => {
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  // подстрой под твой CDN / файловый сервер
  return `${process.env.NEXT_PUBLIC_FILES_BASE_URL || ""}${u}`;
};

const pickName = (c: any) =>
  c?.name ??
  c?.fullName ??
  c?.displayName ??
  c?.companyName ??
  c?.title ??
  c?.user?.name ??
  c?.profile?.name ??
  null;

const pickCity = (x: any) =>
  x?.city?.name ??
  x?.cityName ??
  x?.city ??
  x?.location?.city ??
  x?.address?.city ??
  x?.profile?.city ??
  null;

const pickCategories = (x: any): string[] => {
  const raw =
    x?.categories ??
    x?.skills ??
    x?.tags ??
    x?.categoryList ??
    x?.meta?.categories ??
    [];
  if (!raw) return [];
  // поддержим строки, объекты {name}, {title}
  const arr = Array.isArray(raw) ? raw : [raw];
  return arr
    .map((it: any) => {
      if (typeof it === "string") return it;
      if (typeof it?.name === "string") return it.name;
      if (typeof it?.title === "string") return it.title;
      return null;
    })
    .filter(Boolean) as string[];
};

const pickPhotos = (x: any): string[] => {
  // возможные поля с фотографиями/галереей
  const raw =
    x?.photos ??
    x?.images ??
    x?.gallery ??
    x?.media ??
    x?.attachments ??
    [];
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : [raw];

  const urls = arr
    .map((it: any) => {
      if (typeof it === "string") return it;
      // частые варианты структур
      return (
        it?.url ??
        it?.src ??
        it?.path ??
        it?.fileUrl ??
        it?.publicUrl ??
        null
      );
    })
    .filter(Boolean)
    .map((u: string) => makePublicUrl(u));

  // максимум 3 превью
  return urls.slice(0, 3);
};

export async function fetchRecommendedContractorsForProject(
  projectId?: string,
  params?: { city?: string; take?: number }
) {
  if (!projectId) return { items: [] as RecContractor[], total: 0 };

  const { city, take } = params ?? {};
  const { data } = await api.get(
    `/recommendations/projects/${projectId}/contractors`,
    { params: { city: city || undefined, take: typeof take === "number" ? take : undefined } }
  );

  const items: RecContractor[] = (data?.items ?? []).map((c: any) => ({
    id: String(c.id),
    name: pickName(c),
    about: c.about ?? c.bio ?? c.description ?? null,
    city: pickCity(c),
    rating: typeof c.rating === "number" ? c.rating : null,
    avatarUrl: makePublicUrl(c.avatarUrl),
    categories: pickCategories(c),
    photos: pickPhotos(c),
  }));

  return { items, total: Number(data?.total ?? items.length) };
}

export async function fetchRecommendedProjectsForMe(
  params?: { city?: string; take?: number }
) {
  const { city, take } = params ?? {};
  const { data } = await api.get(`/recommendations/me/projects`, {
    params: { city: city || undefined, take: typeof take === "number" ? take : undefined },
  });

  const items: RecProject[] = (data?.items ?? []).map((p: any) => ({
    id: String(p.id),
    title:
      p?.title ??
      p?.name ??
      p?.headline ??
      (p?.customer ? `Проект #${p.id}` : `Заявка #${p.id}`),
    city: pickCity(p),
    budget: typeof p?.budget === "number" ? p.budget : null,
    description: p?.description ?? p?.details ?? p?.about ?? null,
    categories: pickCategories(p),
    photos: pickPhotos(p),
    customerId:
      p?.customerId ??
      p?.customer?.id ??
      p?.userId ??
      null,
  }));

  return { items, total: Number(data?.total ?? items.length) };
}
