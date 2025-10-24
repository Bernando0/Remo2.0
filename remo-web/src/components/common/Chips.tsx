"use client";

export default function Chips({ items }: { items?: string[] }) {
  if (!items?.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1">
      {items.map((c, i) => (
        <span
          key={`${c}-${i}`}
          className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-700"
        >
          {c}
        </span>
      ))}
    </div>
  );
}
