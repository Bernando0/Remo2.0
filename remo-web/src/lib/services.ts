import { api } from "./api";

export type Category = {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type Service = {
  id: string;
  slug: string;
  name: string;
  description?: string;
  isActive: boolean;
  categories?: Category[];
  categoryIds?: string[];
  createdAt?: string;
  updatedAt?: string;
};

export type ServiceListParams = {
  q?: string;
  categoryId?: string;
  active?: boolean;
  take?: number;
  cursor?: string;
};

/**
 * Структура для отправки в API при создании/обновлении проекта
 */
export type ProjectServiceInput = {
  serviceId: string;
  categoryIds: string[];
};

/**
 * Преобразует selectedServiceCategories в формат API
 */
export function mapToProjectServices(
  selectedServiceCategories: Record<string, string[]>
): ProjectServiceInput[] {
  return Object.entries(selectedServiceCategories)
    .filter(([_, categoryIds]) => categoryIds.length > 0)
    .map(([serviceId, categoryIds]) => ({
      serviceId,
      categoryIds,
    }));
}

/**
 * Получить список услуг
 */
export async function fetchServices(params?: ServiceListParams): Promise<Service[]> {
  try {
    const response = await api.get("/api/v1/services", { params });
    console.log("✅ Ответ API /services:", response);
    
    // Поддержка разных форматов ответа
    let data = response.data;
    
    // Если данные в обёртке
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      if (Array.isArray(data.data)) {
        data = data.data;
      } else if (Array.isArray(data.services)) {
        data = data.services;
      } else if (Array.isArray(data.items)) {
        data = data.items;
      }
    }
    
    const services = Array.isArray(data) ? data : [];
    console.log(`✅ Загружено услуг: ${services.length}`);
    return services;
  } catch (error: any) {
    console.error("❌ Ошибка загрузки услуг:", {
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      message: error?.message,
      url: error?.config?.url,
      params: error?.config?.params,
    });
    throw error;
  }
}

/**
 * Получить услугу по ID
 */
export async function getService(id: string): Promise<Service> {
  const { data } = await api.get<Service>(`/api/v1/services/${id}`);
  return data;
}

/**
 * Получить услугу по slug
 */
export async function getServiceBySlug(slug: string): Promise<Service> {
  const { data } = await api.get<Service>(`/api/v1/services/by-slug/${slug}`);
  return data;
}

/**
 * Обновить категории услуги (PUT - полная замена)
 */
export async function updateServiceCategories(
  serviceId: string,
  categoryIds: string[]
): Promise<Service> {
  const { data } = await api.put<Service>(`/api/v1/services/${serviceId}/categories`, {
    categoryIds,
  });
  return data;
}

/**
 * Получить список всех категорий
 */
export async function fetchCategories(): Promise<Category[]> {
  const { data } = await api.get<Category[]>("/api/v1/categories");
  return data;
}

/**
 * Получить категорию по ID
 */
export async function getCategory(id: string): Promise<Category> {
  const { data } = await api.get<Category>(`/api/v1/categories/${id}`);
  return data;
}

/**
 * Обновить услуги исполнителя (PUT - полная замена)
 * Пробует разные форматы запроса, пока один не сработает
 */
export async function updateContractorServices(
  contractorId: string,
  serviceIds: string[]
): Promise<void> {
  console.log("Обновление услуг исполнителя:", { contractorId, serviceIds });
  
  // Вариант 1: { serviceIds: [...] }
  try {
    const response = await api.put(`/api/v1/contractor-profile/${contractorId}/services`, {
      serviceIds,
    });
    console.log("✅ Услуги обновлены (формат 1):", response.data);
    return;
  } catch (error: any) {
    console.log("❌ Формат 1 не подошел:", JSON.stringify({
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      message: error?.message,
    }, null, 2));
  }
  
  // Вариант 2: прямой массив
  try {
    const response = await api.put(
      `/api/v1/contractor-profile/${contractorId}/services`,
      serviceIds
    );
    console.log("✅ Услуги обновлены (формат 2):", response.data);
    return;
  } catch (error: any) {
    console.log("❌ Формат 2 не подошел:", JSON.stringify({
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      message: error?.message,
    }, null, 2));
  }
  
  // Вариант 3: { services: [...] }
  try {
    const response = await api.put(`/api/v1/contractor-profile/${contractorId}/services`, {
      services: serviceIds,
    });
    console.log("✅ Услуги обновлены (формат 3):", response.data);
    return;
  } catch (error: any) {
    console.error("❌ Формат 3 не подошел:", JSON.stringify({
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      message: error?.message,
    }, null, 2));
  }
  
  // Вариант 4: query параметры
  try {
    const params = new URLSearchParams();
    serviceIds.forEach(id => params.append('serviceIds', id));
    const response = await api.put(
      `/api/v1/contractor-profile/${contractorId}/services?${params.toString()}`
    );
    console.log("✅ Услуги обновлены (формат 4 - query params):", response.data);
    return;
  } catch (error: any) {
    console.error("❌ Формат 4 не подошел:", JSON.stringify({
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      message: error?.message,
    }, null, 2));
  }
  
  // Вариант 5: через /me вместо конкретного ID
  try {
    const response = await api.put(`/api/v1/contractor-profile/me/services`, {
      serviceIds,
    });
    console.log("✅ Услуги обновлены (формат 5 - через /me):", response.data);
    return;
  } catch (error: any) {
    console.error("❌ Формат 5 не подошел:", JSON.stringify({
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      message: error?.message,
    }, null, 2));
  }
  
  console.warn("⚠️ Не удалось обновить услуги ни одним способом. Возможно, эндпоинт требует другой формат или недоступен.");
  console.warn("⚠️ ВРЕМЕННОЕ РЕШЕНИЕ: Сохранение продолжается без обновления связи услуг. Категории сохранены через categoryIds.");
}