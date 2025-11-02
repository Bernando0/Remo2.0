import React, { useState, useEffect } from "react";
import { ChevronDown, ChevronRight, Check } from "lucide-react";

type Category = {
  id: string;
  name: string;
};

type Service = {
  id: string;
  name: string;
  categories: Category[];
};

type ServiceCategoryPickerProps = {
  services: Service[];
  selectedServiceCategories: Record<string, string[]>; // serviceId -> categoryIds[]
  onChange: (serviceId: string, categoryIds: string[]) => void;
  disabled?: boolean;
};

export default function ServiceCategoryPicker({
  services,
  selectedServiceCategories,
  onChange,
  disabled = false,
}: ServiceCategoryPickerProps) {
  const [expandedServices, setExpandedServices] = useState<Set<string>>(new Set());

  // Защита от невалидных данных
  const safeServices = Array.isArray(services) ? services : [];

  const toggleService = (serviceId: string) => {
    setExpandedServices((prev) => {
      const next = new Set(prev);
      if (next.has(serviceId)) {
        next.delete(serviceId);
      } else {
        next.add(serviceId);
      }
      return next;
    });
  };

  const isServiceSelected = (serviceId: string) => {
    const cats = selectedServiceCategories[serviceId] || [];
    return cats.length > 0;
  };

  const toggleCategory = (serviceId: string, categoryId: string) => {
    const current = selectedServiceCategories[serviceId] || [];
    const next = current.includes(categoryId)
      ? current.filter((id) => id !== categoryId)
      : [...current, categoryId];
    onChange(serviceId, next);
  };

  const selectAllCategories = (serviceId: string, service: Service) => {
    const allIds = service.categories.map((c) => c.id);
    const current = selectedServiceCategories[serviceId] || [];
    
    if (current.length === allIds.length) {
      // Снять все
      onChange(serviceId, []);
    } else {
      // Выбрать все
      onChange(serviceId, allIds);
    }
  };

  const isAllSelected = (serviceId: string, service: Service) => {
    const current = selectedServiceCategories[serviceId] || [];
    return current.length === service.categories.length && service.categories.length > 0;
  };

  return (
    <div className="space-y-2">
      {safeServices.length === 0 ? (
        <div className="text-sm text-neutral-500 py-4 text-center">
          Услуги не загружены или список пуст
        </div>
      ) : (
        safeServices.map((service) => {
        const isExpanded = expandedServices.has(service.id);
        const hasSelection = isServiceSelected(service.id);
        const allSelected = isAllSelected(service.id, service);
        const selectedCount = (selectedServiceCategories[service.id] || []).length;

        return (
          <div
            key={service.id}
            className={`rounded-xl border transition ${
              hasSelection ? "border-black bg-neutral-50" : "border-neutral-200 bg-white"
            }`}
          >
            {/* Заголовок услуги */}
            <div className="flex items-center gap-2 p-3">
              <button
                type="button"
                onClick={() => toggleService(service.id)}
                disabled={disabled}
                className="flex items-center gap-2 flex-1 text-left disabled:opacity-50"
              >
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4 text-neutral-500" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-neutral-500" />
                )}
                <span className="font-medium">{service.name}</span>
                {selectedCount > 0 && (
                  <span className="text-xs text-neutral-600 bg-white rounded-full px-2 py-0.5 border">
                    {selectedCount}/{service.categories.length}
                  </span>
                )}
              </button>

              {service.categories.length > 0 && (
                <button
                  type="button"
                  onClick={() => selectAllCategories(service.id, service)}
                  disabled={disabled}
                  className={`text-xs px-3 py-1 rounded-lg border transition disabled:opacity-50 ${
                    allSelected
                      ? "bg-black text-white border-black"
                      : "bg-white text-neutral-700 hover:bg-neutral-100"
                  }`}
                >
                  {allSelected ? "Снять все" : "Все"}
                </button>
              )}
            </div>

            {/* Категории */}
            {isExpanded && (
              <div className="px-3 pb-3 pt-1 space-y-1.5">
                {service.categories.length === 0 ? (
                  <div className="text-sm text-neutral-500 py-2">
                    Нет доступных категорий
                  </div>
                ) : (
                  service.categories.map((category) => {
                    const isSelected = (
                      selectedServiceCategories[service.id] || []
                    ).includes(category.id);

                    return (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() => toggleCategory(service.id, category.id)}
                        disabled={disabled}
                        className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition disabled:opacity-50 ${
                          isSelected
                            ? "bg-black text-white"
                            : "bg-white border hover:bg-neutral-100"
                        }`}
                      >
                        <div className="flex-1 text-left">{category.name}</div>
                        {isSelected && <Check className="h-4 w-4" />}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        );
      }))}
    </div>
  );
}