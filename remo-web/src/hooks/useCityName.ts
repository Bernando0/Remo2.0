"use client";
import { useQuery } from "@tanstack/react-query";
import { fetchCities, type City } from "@/lib/cities";

export function useCityName() {
  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["cities", { take: 100, sortBy: "nameRu" }],
    queryFn: () => fetchCities({ take: 100, sortBy: "nameRu" }),
    staleTime: 60 * 60 * 1000,
  });

  const getCityName = (id?: string | null) => {
    if (!id) return "";
    const c = cities.find((x) => String(x.id) === String(id));
    return c?.nameRu || c?.nameEn || c?.slug || String(id);
  };

  return { getCityName, cities };
}
