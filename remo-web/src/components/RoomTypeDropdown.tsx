// src/components/RoomTypeDropdown.tsx — мини-компонент как на макете
"use client";
export const ROOM_TYPES = [
  { id: "apartment", name: "Квартира" },
  { id: "office", name: "Офис" },
  { id: "house", name: "Дом" },
  { id: "commerce", name: "Коммерческое помещение" },
  { id: "other", name: "Другое" },
] as const;

export default function RoomTypeDropdown({
  value,
  onChange,
}: { value?: string; onChange: (v?: string) => void }) {
  return (
    <details className="group relative">
      <summary className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-yellow-400 px-3 text-sm font-medium">
        Тип помещения
      </summary>
      <div className="absolute z-10 mt-2 w-[220px] rounded-2xl border bg-white p-3 shadow-lg">
        <div className="space-y-1">
          {ROOM_TYPES.map((rt) => {
            const active = value === rt.id;
            return (
              <button
                key={rt.id}
                type="button"
                onClick={() => onChange(active ? undefined : rt.id)}
                className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1 text-left text-sm ${
                  active ? "bg-black text-white" : "bg-white"
                }`}
              >
                {rt.name}
              </button>
            );
          })}
        </div>
        <div className="mt-2 text-right">
          <button
            type="button"
            className="rounded-lg bg-black px-3 py-1 text-sm text-white"
            onClick={() => (document.activeElement as HTMLElement)?.blur()}
          >
            Принять
          </button>
        </div>
      </div>
    </details>
  );
}
