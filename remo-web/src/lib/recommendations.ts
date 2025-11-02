// src/lib/recommendations.ts
import { api } from "@/lib/api";
// getMyContractor больше не обязателен для фильтра по категориям,
// но оставлю тип на будущее
import { type ContractorProfile } from "@/lib/contractor";

/* ───────── Types ───────── */
export type RecContractor = {
  id: string;
  name?: string | null;
  about?: string | null;
  cityId?: string | null;
  cityName?: string | null;
  rating?: number | null;
  avatarUrl?: string | null;
  categories?: string[];
  photos?: string[];
  matchScore?: number | null;
  serviceIds?: string[];
  categoryIds?: string[];
};

export type RecProject = {
  id: string;
  title?: string | null;
  cityId?: string | null;
  city?: string | null;
  budget?: number | null;
  description?: string | null;
  categories?: string[];
  photos?: string[];
  customerId?: string | null;
  matchScore?: number | null;
  serviceIds?: string[];
  categoryIds?: string[];
};

/* ───────── helpers ───────── */
const makePublicUrl = (u?: string | null) => {
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  const filesBase =
    process.env.NEXT_PUBLIC_FILES_BASE_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    "";
  return `${filesBase}${u.startsWith("/") ? "" : "/"}${u}`;
};

const pickName = (x: any) =>
  x?.name ??
  x?.fullName ??
  x?.displayName ??
  x?.companyName ??
  x?.title ??
  x?.user?.name ??
  x?.profile?.name ??
  null;

const pickCityId = (x: any) =>
  x?.cityId ?? x?.city?.id ?? x?.location?.cityId ?? x?.address?.cityId ?? null;

const pickCityName = (x: any) =>
  x?.cityName ??
  x?.city?.name ??
  x?.city?.nameRu ??
  x?.city?.title ??
  x?.location?.city ??
  x?.address?.city ??
  null;

const pickCategories = (x: any): string[] => {
  const raw =
    x?.categories ??
    x?.skills ??
    x?.tags ??
    x?.categoryList ??
    x?.meta?.categories ??
    [];
  const arr = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return arr
    .map((it: any) => {
      if (typeof it === "string") return it;
      if (typeof it?.name === "string") return it.name;
      if (typeof it?.title === "string") return it.title;
      if (typeof it?.nameRu === "string") return it.nameRu;
      return null;
    })
    .filter(Boolean) as string[];
};

/** Собираем categoryIds из произвольной структуры */
const pickCategoryIds = (x: any): string[] => {
  const ids = new Set<string>();

  if (Array.isArray(x?.categoryIds)) {
    for (const id of x.categoryIds) if (id) ids.add(String(id));
  }

  if (Array.isArray(x?.categories)) {
    for (const c of x.categories) {
      const id =
        typeof c === "string"
          ? null
          : c?.id
          ? String(c.id)
          : c?.categoryId
          ? String(c.categoryId)
          : null;
      if (id) ids.add(id);
    }
  }

  if (Array.isArray(x?.services)) {
    for (const s of x.services) {
      if (Array.isArray(s?.categoryIds)) {
        for (const id of s.categoryIds) if (id) ids.add(String(id));
      }
      if (Array.isArray(s?.categories)) {
        for (const c of s.categories) {
          const id =
            c?.id ? String(c.id) : c?.categoryId ? String(c.categoryId) : null;
          if (id) ids.add(id);
        }
      }
      if (Array.isArray(s?.selectedCategories)) {
        for (const sc of s.selectedCategories) {
          if (sc?.categoryId) ids.add(String(sc.categoryId));
          const alt = sc?.category?.id;
          if (alt) ids.add(String(alt));
        }
      }
    }
  }

  return Array.from(ids);
};

/** Категории, которые бек явно пометил в match (только категории, не сервисы) */
const pickMatchCategoryIds = (rec: any): string[] => {
  const ids = new Set<string>();
  const cats = rec?.match?.categories;
  if (Array.isArray(cats)) {
    for (const c of cats) {
      if (Array.isArray(c?.categoryIds)) {
        for (const id of c.categoryIds) if (id) ids.add(String(id));
      }
      if (c?.categoryId) ids.add(String(c.categoryId));
      const alt = c?.category?.id;
      if (alt) ids.add(String(alt));
    }
  }
  return Array.from(ids);
};

const pickServiceIds = (x: any): string[] => {
  // НЕ используем сервисы в фильтрации
  if (!x) return [];
  if (Array.isArray(x.serviceIds) && x.serviceIds.length)
    return x.serviceIds.map(String);

  if (Array.isArray(x.services) && x.services.length) {
    const ids = x.services
      .map((s: any) => {
        if (typeof s === "string") return s;
        if (s?.id) return String(s.id);
        if (s?.serviceId) return String(s.serviceId);
        if (s?.service?.id) return String(s.service.id);
        return null;
      })
      .filter(Boolean) as string[];
    if (ids.length) return ids;
  }

  if (x.serviceId) return [String(x.serviceId)];
  if (x.service?.id) return [String(x.service.id)];
  return [];
};

const pickPhotos = (x: any): string[] => {
  const raw =
    x?.photos ?? x?.images ?? x?.gallery ?? x?.media ?? x?.attachments ?? [];
  const arr = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const urls = arr
    .map((it: any) => {
      if (typeof it === "string") return it;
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
  return urls.slice(0, 3);
};

/* ───────── mappers ───────── */
function mapContractor(rec: any): RecContractor {
  const c = rec?.contractor ?? rec?.item ?? rec;
  return {
    id: String(c?.id ?? rec?.id),
    name: pickName(c),
    about: c?.about ?? c?.bio ?? c?.description ?? null,
    cityId: pickCityId(c),
    cityName: pickCityName(c),
    rating: typeof c?.rating === "number" ? c.rating : null,
    avatarUrl: makePublicUrl(c?.avatarUrl),
    categories: pickCategories(c),
    photos: pickPhotos(c),
    matchScore: typeof rec?.matchScore === "number" ? rec.matchScore : null,
    serviceIds: pickServiceIds(c),
    categoryIds: pickCategoryIds(c),
  };
}

function mapProject(rec: any): RecProject {
  const p = rec?.project ?? rec?.item ?? rec;
  const title =
    p?.title ??
    p?.name ??
    p?.headline ??
    (p?.customer ? `Проект #${p?.id}` : `Заявка #${p?.id}`);

  // categoryIds = из самого проекта И + из rec.match.categories
  const idsFromProject = pickCategoryIds(p);
  const idsFromMatch = pickMatchCategoryIds(rec);
  const mergedCategoryIds = Array.from(new Set([...idsFromProject, ...idsFromMatch]));

  return {
    id: String(p?.id ?? rec?.id),
    title,
    cityId: pickCityId(p),
    city: pickCityName(p),
    budget:
      typeof p?.budget === "number"
        ? p.budget
        : typeof p?.budgetEstimated === "number"
        ? p.budgetEstimated
        : null,
    description: p?.description ?? p?.details ?? p?.about ?? null,
    categories: pickCategories(p),
    photos: pickPhotos(p),
    customerId: p?.customerId ?? p?.customer?.id ?? p?.userId ?? null,
    matchScore: typeof rec?.matchScore === "number" ? rec.matchScore : null,
    serviceIds: pickServiceIds(p),
    categoryIds: mergedCategoryIds,
  };
}

/* ───────── filters ───────── */
function filterByCityId<T extends { cityId?: string | null }>(
  arr: T[],
  cityId?: string
) {
  const wanted = (cityId || "").trim();
  if (!wanted) return arr;
  return arr.filter((x) => x.cityId && String(x.cityId) === String(wanted));
}

/* ───────── API ───────── */

/**
 * Рекомендованные проекты для подрядчика.
 * Правило: проект учитывается, только если бек прислал пересечение категорий
 * (наличие `match.categories` с непустыми `categoryIds`). Совпадения по сервисам игнорим.
 * doFetch НЕ трогаем.
 */
export async function fetchRecommendedProjectsByContractor(
  contractorId: string,
  params?: {
    take?: number;
    onlyOpen?: boolean;
    sameCityBoost?: number;
    cityId?: string;
  }
) {
  const take = params?.take ?? 20;
  const q: any = { take };
  if (typeof params?.onlyOpen === "boolean") q.onlyOpen = params.onlyOpen;
  if (typeof params?.sameCityBoost === "number") q.sameCityBoost = params.sameCityBoost;

  // бек сам знает текущего пользователя; id в path не требуется
  const doFetch = async (_idForPath: string) => {
    const { data } = await api.get(`/recommendations/projects/by-contractor`, {
      params: q,
      withCredentials: true,
    });

    const raw: any[] = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];

    // 1) Берём только те, где бек дал match по КАТЕГОРИЯМ (не по сервисам)
    const onlyWithCategoryMatch = raw.filter((rec) => {
      const mids = pickMatchCategoryIds(rec);
      return mids.length > 0;
    });

    // 2) Маппим в RecProject, при этом categoryIds = idsFromProject ∪ idsFromMatch
    const mapped = onlyWithCategoryMatch.map(mapProject);

    return mapped;
  };

  let items: RecProject[] = [];
  try {
    items = await doFetch(contractorId);
  } catch (e: any) {
    // если бек отдаёт 404 → пусто
    if (e?.response?.status === 404) {
      items = [];
    } else {
      throw e;
    }
  }

  // Доп. фильтр по городу (клиентский)
  items = filterByCityId(items, params?.cityId);

  return { items, total: items.length };
}

/**
 * Рекомендованные исполнители для проекта (без изменений).
 */
export async function fetchRecommendedContractorsByProject(
  projectId: string,
  params?: { take?: number }
) {
  try {
    const { data } = await api.get(
      `/recommendations/contractors/by-project/${encodeURIComponent(projectId)}`,
      { params: { take: params?.take ?? 12 } }
    );
    const raw = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
    return { items: raw.map(mapContractor), total: Number(data?.total ?? raw.length) };
  } catch (e: any) {
    if (e?.response?.status === 404) {
      return { items: [], total: 0 };
    }
    throw e;
  }
}

/**
 * Рекомендованные исполнители для клиента (без изменений).
 */
export async function fetchRecommendedContractorsForClient(params?: { take?: number }) {
  try {
    const { data } = await api.get(`/recommendations/contractors/for-client`, {
      params: { take: params?.take ?? 12 },
    });
    const raw = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
    return { items: raw.map(mapContractor), total: Number(data?.total ?? raw.length) };
  } catch (e: any) {
    if (e?.response?.status === 404) {
      return { items: [], total: 0 };
    }
    throw e;
  }
}
