// app/(dashboard)/contractor/edit/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getMyContractor,
  updateMyContractor,
  listContractorAttachments,
  uploadContractorAttachment,
  deleteContractorAttachment,
  type ContractorProfile,
  type Attachment,
  makePublicUrl,
} from "@/lib/contractor";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_MB = 20;
const MAX_FILES = 30;

type Picked = {
  file: File;
  url: string; // preview
};

export default function ContractorEditPage() {
  const qc = useQueryClient();
  const router = useRouter();

  // 1) Тянем профиль и текущие вложения
  const { data: contractor, isLoading: loadingMe } = useQuery<ContractorProfile>({
    queryKey: ["contractor", "me"],
    queryFn: getMyContractor,
  });

  const { data: attachments = [], isLoading: loadingAtt } = useQuery<Attachment[]>({
    queryKey: ["contractor", "me", "attachments"],
    queryFn: listContractorAttachments,
  });

  // 2) Локальные поля формы
  const [companyName, setCompanyName] = useState("");
  const [about, setAbout] = useState("");
  // если нужны категории — подключите сюда свой источник
  const [categoryIds, setCategoryIds] = useState<string[]>([]);

  // 3) Локальная корзина и новые файлы (всё применим только при сохранении)
  const [toDelete, setToDelete] = useState<Set<string>>(new Set());
  const [picked, setPicked] = useState<Picked[]>([]);
  const [coverId, setCoverId] = useState<string | null>(null);
  const [logoId, setLogoId] = useState<string | null>(null);

  useEffect(() => {
    if (contractor) {
      setCompanyName(contractor.companyName ?? "");
      setAbout(contractor.about ?? "");
      // если бэк возвращает categoryIds — отразим
      if ((contractor as any).categoryIds) {
        setCategoryIds((contractor as any).categoryIds as string[]);
      }
      // стартовые значения cover/logo можно определить по своим правилам
      // у вас ранее обложкой считали первый элемент:
      if (!coverId && attachments.length) {
        setCoverId(attachments[0].id);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contractor]);

  // 4) Добавление новых файлов (пока только в локальном состоянии)
  const onFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const next: Picked[] = [];
    for (const f of Array.from(files)) {
      if (!ACCEPTED.includes(f.type)) {
        toast.error(`Формат не поддерживается: ${f.name}`);
        continue;
      }
      if (f.size > MAX_MB * 1024 * 1024) {
        toast.error(`Слишком большой файл (> ${MAX_MB}MB): ${f.name}`);
        continue;
      }
      next.push({ file: f, url: URL.createObjectURL(f) });
    }
    setPicked(prev => {
      const total = prev.length + next.length + attachments.length - toDelete.size;
      if (total > MAX_FILES) {
        toast.error(`Максимум ${MAX_FILES} файлов в портфолио`);
      }
      return [...prev, ...next].slice(0, Math.max(0, MAX_FILES - (attachments.length - toDelete.size)));
    });
  };

  const toggleDelete = (id: string) => {
    setToDelete(prev => {
      const cp = new Set(prev);
      if (cp.has(id)) cp.delete(id);
      else cp.add(id);
      // если удаляем выбранные cover/logo — снимем выбор
      if (cp.has(coverId || "") && coverId === id) setCoverId(null);
      if (cp.has(logoId || "") && logoId === id) setLogoId(null);
      return cp;
    });
  };

  const removePicked = (idx: number) => {
    setPicked(prev => {
      const cp = [...prev];
      URL.revokeObjectURL(cp[idx].url);
      cp.splice(idx, 1);
      return cp;
    });
  };

  useEffect(() => () => picked.forEach(p => URL.revokeObjectURL(p.url)), [picked]);

  // 5) Сохранение — все действия пачкой
  const saveMut = useMutation({
    mutationFn: async () => {
      // a) загружаем новые
      const uploaded: Attachment[] = [];
      for (const p of picked) {
        const a = await uploadContractorAttachment(p.file);
        uploaded.push(a);
      }

      // b) удаляем помеченные
      for (const id of toDelete) {
        await deleteContractorAttachment(id);
      }

      // c) вычисляем итоговый список вложений (после загрузок/удалений)
      //    (только для определения cover/logo, если ваш бэк это примет)
      const afterIds = [
        ...attachments.filter(a => !toDelete.has(a.id)).map(a => a.id),
        ...uploaded.map(a => a.id),
      ];

      const finalCoverId =
        coverId && afterIds.includes(coverId) ? coverId : afterIds[0] ?? null;
      const finalLogoId =
        logoId && afterIds.includes(logoId) ? logoId : null;

      // d) PATCH профиль
      // ВНИМАНИЕ: если ваш backend не поддерживает logoAttachmentId/coverAttachmentId,
      // удалите эти поля из payload.
      await updateMyContractor({
        companyName,
        about,
        categoryIds,
        // опционально (если бэк умеет):
        // @ts-expect-error — возможные доп. поля
        logoAttachmentId: finalLogoId || undefined,
        
        coverAttachmentId: finalCoverId || undefined,
      });
    },
    onSuccess: async () => {
      toast.success("Профиль обновлён");
      // Обновим кэши
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["contractor", "me"] }),
        qc.invalidateQueries({ queryKey: ["contractor", "me", "attachments"] }),
      ]);
      router.push("/dashboard/profile");
    },
    onError: (e: any) => {
      toast.error(e?.response?.data?.message ?? "Не удалось сохранить профиль");
    },
  });

  const liveList = useMemo(() => {
    // что показываем в гриде превью: существующие (кроме помеченных) + новые
    const existing = attachments.filter(a => !toDelete.has(a.id)).map(a => ({
      id: a.id,
      url: makePublicUrl(a.url) || makePublicUrl(`/attachments/${a.id}`),
      filename: a.filename,
      isNew: false,
    }));
    const news = picked.map((p, idx) => ({
      id: `new-${idx}`,
      url: p.url,
      filename: p.file.name,
      isNew: true,
    }));
    return [...existing, ...news];
  }, [attachments, toDelete, picked]);

  if (loadingMe || loadingAtt) return <div className="p-6">Загрузка…</div>;

  return (
    <main className="mx-auto max-w-3xl p-6 space-y-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Редактирование профиля исполнителя</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.back()} disabled={saveMut.isPending}>
            Отмена
          </Button>
          <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
            {saveMut.isPending ? "Сохраняем…" : "Сохранить"}
          </Button>
        </div>
      </header>

      {/* Основные поля */}
      <section className="rounded-2xl border bg-white p-5 space-y-3">
        <label className="block">
          <div className="text-sm text-neutral-600 mb-1">Название компании</div>
          <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="ООО «СтройПро»" />
        </label>

        <label className="block">
          <div className="text-sm text-neutral-600 mb-1">О себе</div>
          <Textarea rows={6} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="Коротко опишите опыт и специализацию" />
        </label>

        {/* Если нужны категории — вставьте сюда ваш селектор и вызывайте setCategoryIds([...]) */}
      </section>

      {/* Логотип / Обложка */}
      <section className="rounded-2xl border bg-white p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-medium">Изображения</h2>
            <p className="text-sm text-neutral-500">
              Поддержка: JPG/PNG/WebP/AVIF. До {MAX_FILES} файлов, максимум {MAX_MB}MB каждый.
              Все операции применяются после нажатия «Сохранить».
            </p>
          </div>
          <label className="inline-flex items-center px-3 h-10 rounded-md border cursor-pointer">
            <input type="file" accept={ACCEPTED.join(",")} multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
            Добавить файлы
          </label>
        </div>

        {liveList.length ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {liveList.map((item, idx) => {
              const isExisting = !item.isNew;
              const id = isExisting ? item.id : `new-${idx}`;
              const isMarkedDelete = isExisting && toDelete.has(item.id);
              const isCover = (isExisting ? id === coverId : false);
              const isLogo = (isExisting ? id === logoId : false);

              return (
                <figure key={id} className={`relative rounded-lg border overflow-hidden ${isMarkedDelete ? "opacity-50" : ""}`}>
                  <img src={item.url} alt={item.filename} className="h-36 w-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-2 flex gap-2">
                    {isExisting ? (
                      <>
                        <button
                          type="button"
                          className={`text-xs px-2 py-1 rounded bg-white ${isCover ? "font-semibold" : ""}`}
                          onClick={() => setCoverId(item.id)}
                          disabled={saveMut.isPending}
                          title="Сделать обложкой"
                        >
                          Обложка
                        </button>
                        <button
                          type="button"
                          className={`text-xs px-2 py-1 rounded bg-white ${isLogo ? "font-semibold" : ""}`}
                          onClick={() => setLogoId(item.id)}
                          disabled={saveMut.isPending}
                          title="Сделать логотипом"
                        >
                          Лого
                        </button>
                        <button
                          type="button"
                          className="text-xs px-2 py-1 rounded bg-white"
                          onClick={() => toggleDelete(item.id)}
                          disabled={saveMut.isPending}
                          title={isMarkedDelete ? "Вернуть" : "Удалить"}
                        >
                          {isMarkedDelete ? "Вернуть" : "Удалить"}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="text-xs px-2 py-1 rounded bg-white"
                        onClick={() => removePicked(idx - (attachments.filter(a => !toDelete.has(a.id)).length))}
                        disabled={saveMut.isPending}
                        title="Убрать из загрузки"
                      >
                        Убрать
                      </button>
                    )}
                  </div>
                </figure>
              );
            })}
          </div>
        ) : (
          <div className="text-sm text-neutral-500">Пока нет изображений.</div>
        )}
      </section>
    </main>
  );
}
