"use client";
import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ContractorListItem } from "@/lib/contractors";
import ProjectPickerDialog from "@/components/contractor/ProjectPickerDialog";
import { startConversation } from "@/lib/chat";

export default function ContractorCard({ c }: { c: ContractorListItem }) {
  const title = c.name || c.companyName || "Исполнитель";
  const chips = (c.categories?.map((x) => x.name).filter(Boolean) ?? []) as string[];

  const router = useRouter();
  const [pickOpen, setPickOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const rawCity: any = (c as any).cityName ?? (c as any).city ?? undefined;
const city =
  typeof rawCity === "string"
    ? rawCity
    : rawCity
    ? rawCity.nameRu || rawCity.name || rawCity.slug || ""
    : undefined;

  const onPick = async (projectId: string) => {
    try {
      setLoading(true);
      const { conversationId } = await startConversation({
        projectId,
        contractorId: c.id,
        text: "Здравствуйте! Хочу обсудить проект.",
      });
      setPickOpen(false);
      router.push(`/dashboard/chat?c=${encodeURIComponent(conversationId)}`);
    } catch (e) {
      console.error(e);
      setPickOpen(false);
    } finally {
      setLoading(false);
    }
  };

  const visible = chips.slice(0, 2);
  const more = Math.max(0, chips.length - visible.length);

  return (
    <article className="rounded-2xl border bg-white p-4 hover:shadow-sm transition">
      <div className="flex items-center gap-3">
        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl bg-neutral-200">
          {c.avatarUrl ? (
            <Image src={c.avatarUrl} alt={title} fill sizes="48px" className="object-cover" unoptimized />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-neutral-500">—</div>
          )}
        </div>
        <div className="min-w-0">
          <div className="font-semibold leading-tight">{title}</div>
          {city && <div className="text-xs text-neutral-500 mt-0.5">{city}</div>}
        </div>
      </div>

      {(visible.length > 0 || more > 0) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {visible.map((name, i) => (
            <span key={i} className="inline-flex items-center rounded-full border px-3 py-1 text-xs text-neutral-800">
              {name}
            </span>
          ))}
          {more > 0 && (
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-neutral-100 text-xs text-neutral-600">
              +{more}
            </span>
          )}
        </div>
      )}

      {c.about && <p className="mt-3 line-clamp-2 text-sm text-neutral-700">{c.about}</p>}

      <div className="mt-4">
        <button
          type="button"
          onClick={() => setPickOpen(true)}
          className="inline-flex h-9 items-center rounded-lg bg-black px-3 text-sm text-white disabled:opacity-60"
          disabled={loading}
        >
          {loading ? "Открываем…" : "Написать"}
        </button>
      </div>

      <ProjectPickerDialog open={pickOpen} onClose={() => setPickOpen(false)} onPick={onPick} />
    </article>
  );
}

