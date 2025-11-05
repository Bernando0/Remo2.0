// "use client";

// import { useEffect, useState } from "react";
// import { useParams, useRouter } from "next/navigation";
// import { useQuery } from "@tanstack/react-query";
// import Image from "next/image";
// import { Button } from "@/components/ui/button";
// import {
//   getContractorProfile,
//   getContractorAttachments,
//   type PublicContractorProfile,
//   type Attachment,
//   makePublicUrl,
// } from "@/lib/contractor";
// import { startConversation } from "@/lib/chat";
// import { useAuth } from "@/stores/auth";
// import ProjectPickerDialog from "@/components/contractor/ProjectPickerDialog";
// import { api } from "@/lib/api";

// /* ────────────────────────────────────────────────────────────
//    Картинка с авторизацией: тянем blob через axios (с токеном)
//    ──────────────────────────────────────────────────────────── */
// function AuthImage({
//   src,
//   alt,
//   className,
// }: {
//   src: string;
//   alt?: string;
//   className?: string;
// }) {
//   const [blobUrl, setBlobUrl] = useState<string | null>(null);
//   const [err, setErr] = useState<unknown>(null);

//   useEffect(() => {
//     let cancelled = false;
//     let url: string | null = null;

//     (async () => {
//       try {
//         const res = await api.get(src, { responseType: "blob" });
//         url = URL.createObjectURL(res.data);
//         if (!cancelled) setBlobUrl(url);
//       } catch (e) {
//         setErr(e);
//       }
//     })();

//     return () => {
//       cancelled = true;
//       if (url) URL.revokeObjectURL(url);
//     };
//   }, [src]);

//   if (err) {
//     return (
//       <div className="w-full h-full grid place-items-center text-neutral-400">
//         🙂
//       </div>
//     );
//   }
//   if (!blobUrl) {
//     return <div className="w-full h-full bg-neutral-200 animate-pulse rounded-2xl" />;
//   }
//   return <img src={blobUrl} alt={alt} className={className} />;
// }

// export default function ContractorPublicPage() {
//   const params = useParams();
//   const router = useRouter();
//   const { me } = useAuth();
//   const contractorId = params.id as string;

//   const [pickOpen, setPickOpen] = useState(false);
//   const [loading, setLoading] = useState(false);

//   // Профиль исполнителя
//   const { data: profile, isLoading: loadingProfile } = useQuery<PublicContractorProfile>({
//     queryKey: ["contractor", "public", contractorId],
//     queryFn: () => getContractorProfile(contractorId),
//     enabled: !!contractorId,
//   });

//   // Портфолио
//   const { data: portfolio = [] } = useQuery<Attachment[]>({
//     queryKey: ["contractor", "public", contractorId, "attachments"],
//     queryFn: () => getContractorAttachments(contractorId),
//     enabled: !!contractorId,
//   });

//   const onPick = async (projectId: string) => {
//     try {
//       setLoading(true);
//       const { conversationId } = await startConversation({
//         projectId,
//         contractorId,
//         text: "Здравствуйте! Хочу обсудить проект.",
//       });
//       setPickOpen(false);
//       router.push(`/dashboard/chat?c=${encodeURIComponent(conversationId)}`);
//     } catch (e) {
//       console.error("Error starting conversation:", e);
//     } finally {
//       setLoading(false);
//     }
//   };

//   if (loadingProfile) {
//     return (
//       <div className="flex items-center justify-center min-h-screen">
//         <div className="text-neutral-500">Загрузка профиля…</div>
//       </div>
//     );
//   }

//   if (!profile) {
//     return (
//       <div className="flex flex-col items-center justify-center min-h-screen gap-4">
//         <div className="text-neutral-600">Профиль не найден</div>
//         <Button onClick={() => router.back()}>Назад</Button>
//       </div>
//     );
//   }

//   const title = profile.companyName || (profile as any).name || "Исполнитель";

//   // Название города
//   let cityName = "";
//   const cityData = profile.city || (profile as any).cityName;
//   if (typeof cityData === "string") cityName = cityData;
//   else if (cityData && typeof cityData === "object") {
//     cityName =
//       (cityData as any).nameRu ||
//       (cityData as any).nameEn ||
//       (cityData as any).slug ||
//       "";
//   }

//   const isClient = me?.role === "CLIENT";

//   /* ────────────────────────────────────────────────────────────
//      Итоговый src для аватара:
//      1) profile.avatarUrl
//      2) user.avatarUrl (если API вшивает user внутрь ответа)
//      3) /api/v1/users/:id/avatar/download  (приватный; грузим через AuthImage)
//      4) первая фотка из портфолио
//      Всё прогоняем через makePublicUrl для абсолютного URL.
//      ──────────────────────────────────────────────────────────── */
//   const rawAvatar =
//     (profile as any).avatarUrl ??
//     (profile as any)?.user?.avatarUrl ??
//     (profile.userId ? `/api/v1/users/${profile.userId}/avatar/download` : undefined) ??
//     (portfolio[0]?.publicUrl || portfolio[0]?.url);

//   const avatarSrc = rawAvatar ? makePublicUrl(rawAvatar) : undefined;

//   return (
//     <main className="mx-auto max-w-5xl p-6 space-y-8">
//       {/* Профиль */}
//       <section className="rounded-2xl border bg-white p-6">
//         <div className="flex flex-col md:flex-row gap-6">
//           {/* Аватар */}
//           <div className="relative h-32 w-32 overflow-hidden rounded-2xl bg-neutral-200 border">
//             {avatarSrc ? (
//               /\/api\/v1\/users\/[^/]+\/avatar\/download/i.test(avatarSrc) ? (
//                 <AuthImage src={avatarSrc} alt={title} className="object-cover w-full h-full" />
//               ) : (
//                 <Image
//                   src={avatarSrc}
//                   alt={title}
//                   fill
//                   sizes="128px"
//                   className="object-cover"
//                   unoptimized
//                 />
//               )
//             ) : (
//               <div className="flex h-full w-full items-center justify-center text-4xl text-neutral-400">
//                 🙂
//               </div>
//             )}
//           </div>

//           {/* Основная информация */}
//           <div className="flex-1 min-w-0">
//             <h1 className="text-3xl font-semibold mb-2">{title}</h1>

//             {cityName && (
//               <div className="flex items-center gap-2 text-neutral-600 mb-3">
//                 <span>📍</span>
//                 <span>{cityName}</span>
//               </div>
//             )}

//             {/* Статистика */}
//             <div className="flex flex-wrap gap-4 mb-4">
//               {typeof profile.rating === "number" && (
//                 <div className="flex items-center gap-1">
//                   <span className="text-yellow-500">★</span>
//                   <span className="font-medium">{profile.rating.toFixed(1)}</span>
//                   {typeof profile.reviewsCount === "number" && profile.reviewsCount > 0 && (
//                     <span className="text-sm text-neutral-500">
//                       ({profile.reviewsCount}{" "}
//                       {profile.reviewsCount === 1 ? "отзыв" : "отзывов"})
//                     </span>
//                   )}
//                 </div>
//               )}
//             </div>

//             {/* Кнопка "Написать" */}
//             {isClient && (
//               <Button onClick={() => setPickOpen(true)} disabled={loading} size="lg">
//                 {loading ? "Открываем…" : "Написать исполнителю"}
//               </Button>
//             )}
//           </div>
//         </div>

//         {/* О себе */}
//         {profile.about && (
//           <div className="mt-6 pt-6 border-t">
//             <h2 className="text-xl font-semibold mb-3">О себе</h2>
//             <p className="text-neutral-700 whitespace-pre-wrap leading-relaxed">
//               {profile.about}
//             </p>
//           </div>
//         )}

//         {/* Категории */}
//         {profile.categories && profile.categories.length > 0 && (
//           <div className="mt-6 pt-6 border-t">
//             <h2 className="text-xl font-semibold mb-3">Специализация</h2>
//             <div className="flex flex-wrap gap-2">
//               {profile.categories.map((cat) => (
//                 <span
//                   key={cat.id}
//                   className="inline-flex items-center rounded-full border bg-white px-4 py-2 text-sm"
//                 >
//                   {cat.name}
//                 </span>
//               ))}
//             </div>
//           </div>
//         )}
//       </section>

//       {/* Портфолио */}
//       <section className="rounded-2xl border bg-white p-6">
//         <h2 className="text-xl font-semibold mb-4">Портфолио</h2>
//         {portfolio.length > 0 ? (
//           <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
//             {portfolio.map((att, i) => {
//               const src = att.publicUrl || att.url;
//               const url = src ? makePublicUrl(src) : undefined;
//               return (
//                 <figure
//                   key={att.id}
//                   className="relative aspect-square rounded-xl border bg-neutral-100 overflow-hidden"
//                 >
//                   {url ? (
//                     <img
//                       src={url}
//                       alt={att.filename || `Работа ${i + 1}`}
//                       className="h-full w-full object-cover"
//                       onError={(e) => {
//                         console.error(`❌ Portfolio image ${i + 1} failed:`, url);
//                         e.currentTarget.style.display = "none";
//                         const fallback = e.currentTarget.nextElementSibling as HTMLElement;
//                         if (fallback) fallback.style.zIndex = "0";
//                       }}
//                     />
//                   ) : null}
//                   <div
//                     className="absolute inset-0 flex flex-col items-center justify-center text-neutral-400 text-xs p-2"
//                     style={{ zIndex: url ? "-10" : "0" }}
//                   >
//                     <span className="text-2xl mb-1">📷</span>
//                     <span className="text-center break-words">
//                       {att.filename || "Нет фото"}
//                     </span>
//                   </div>
//                 </figure>
//               );
//             })}
//           </div>
//         ) : (
//           <div className="text-neutral-500 text-center py-8">
//             Пока нет фотографий в портфолио
//           </div>
//         )}
//       </section>

//       <ProjectPickerDialog
//         open={pickOpen}
//         onClose={() => setPickOpen(false)}
//         onPick={onPick}
//       />
//     </main>
//   );
// }

// "use client";

// import { useEffect, useMemo, useState } from "react";
// import { useParams, useRouter } from "next/navigation";
// import { useQuery } from "@tanstack/react-query";
// import Image from "next/image";
// import { Button } from "@/components/ui/button";
// import ProjectPickerDialog from "@/components/contractor/ProjectPickerDialog";
// import { useAuth } from "@/stores/auth";
// import { api } from "@/lib/api";

// import {
//   getContractorProfile,
//   getContractorAttachments,
//   type PublicContractorProfile,
//   type Attachment,
//   makePublicUrl,
// } from "@/lib/contractor";

// import {
//   normalizeContractorListItem,
//   type ContractorListItem,
// } from "@/lib/contractors";

// // Иконки, совместимые с lucide-react@0.544.0
// import {
//   Paintbrush,
//   Hammer,
//   Wrench,
//   Briefcase,
//   ToolCase,
//   Image as Wallpaper,
// } from "lucide-react";

// // Справочник услуг (как в личном профиле)
// import { fetchServices, type Service } from "@/lib/services";
// import FavoriteButton from "@/components/FavoriteButton";



// /* ────────────────────────────────────────────────────────────
//    Изображение через авторизованный запрос (blob + Bearer token)
//    ──────────────────────────────────────────────────────────── */
// function AuthImage({
//   src,
//   alt,
//   className,
// }: {
//   src: string;
//   alt?: string;
//   className?: string;
// }) {
//   const [blobUrl, setBlobUrl] = useState<string | null>(null);
//   const [err, setErr] = useState<unknown>(null);

//   useEffect(() => {
//     let cancelled = false;
//     let url: string | null = null;

//     (async () => {
//       try {
//         const res = await api.get(src, { responseType: "blob" });
//         url = URL.createObjectURL(res.data);
//         if (!cancelled) setBlobUrl(url);
//       } catch (e) {
//         setErr(e);
//       }
//     })();

//     return () => {
//       cancelled = true;
//       if (url) URL.revokeObjectURL(url);
//     };
//   }, [src]);

//   if (err) {
//     return (
//       <div className="w-full h-full grid place-items-center text-neutral-400">
//         🙂
//       </div>
//     );
//   }
//   if (!blobUrl) {
//     return <div className="w-full h-full bg-neutral-200 animate-pulse rounded-2xl" />;
//   }
//   return <img src={blobUrl} alt={alt} className={className} />;
// }

// /* ────────────────────────────────────────────────────────────
//    Вспомогалки для «Услуг» — как в личном профиле
//    ──────────────────────────────────────────────────────────── */
// function ServiceIcon({ slug, name }: { slug?: string; name: string }) {
//   const s = (slug || name || "").toLowerCase();
//   if (s.includes("отдел") || s.includes("покра") || s.includes("шпак")) return <Paintbrush className="h-5 w-5" />;
//   if (s.includes("столяр") || s.includes("монтаж") || s.includes("перегород")) return <Hammer className="h-5 w-5" />;
//   if (s.includes("сантех") || s.includes("тех")) return <Wrench className="h-5 w-5" />;
//   if (s.includes("окн") || s.includes("двер")) return <ToolCase className="h-5 w-5" />;
//   if (s.includes("обои")) return <Wallpaper className="h-5 w-5" />;
//   return <Briefcase className="h-5 w-5" />;
// }

// function Chip({ children }: { children: React.ReactNode }) {
//   return (
//     <span className="inline-flex items-center rounded-full border px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-neutral-800 bg-white">
//       {children}
//     </span>
//   );
// }

// /* ────────────────────────────────────────────────────────────
//    Компонент страницы
//    ──────────────────────────────────────────────────────────── */
// export default function ContractorPublicPage() {
//   const params = useParams();
//   const router = useRouter();
//   const { me } = useAuth();
//   const contractorId = params.id as string;

//   const [pickOpen, setPickOpen] = useState(false);
//   const [loading, setLoading] = useState(false);

//   // 1) Профиль (сырые данные)
//   const { data: rawProfile, isLoading: loadingProfile } = useQuery<PublicContractorProfile>({
//     queryKey: ["contractor", "public", contractorId],
//     queryFn: () => getContractorProfile(contractorId),
//     enabled: !!contractorId,
//     staleTime: 60_000,
//   });

//   // 2) Портфолио
//   const { data: portfolio = [] } = useQuery<Attachment[]>({
//     queryKey: ["contractor", "public", contractorId, "attachments"],
//     queryFn: () => getContractorAttachments(contractorId),
//     enabled: !!contractorId,
//     staleTime: 60_000,
//   });

//   // 3) Нормализация профиля до формата каталога (как в карточке)
//   const normalized: ContractorListItem | null = useMemo(() => {
//     if (!rawProfile) return null;
//     const enriched = { ...rawProfile, user: (rawProfile as any).user ?? undefined };
//     return normalizeContractorListItem(enriched);
//   }, [rawProfile]);

//   // 4) Подтягиваем Справочник Услуг (как в личном профиле)
//   const { data: allServices = [] } = useQuery<Service[]>({
//     queryKey: ["services", "public-page"],
//     queryFn: () => fetchServices({ active: true }),
//     staleTime: 5 * 60_000,
//     enabled: !!rawProfile, // когда профиль уже есть
//   });

//   // 5) Группируем категории ИМЕННО как в личном профиле
//   const serviceGroups = useMemo(() => {
//     if (!rawProfile || !allServices.length) return [] as Array<{ service: Service; categories: Array<{ id: string; name: string }> }>;

//     // берём categoryIds из профиля; если нет — собираем из categories
//     const ids: string[] =
//       (rawProfile.categoryIds && rawProfile.categoryIds.length
//         ? rawProfile.categoryIds
//         : (rawProfile.categories || []).map((c) => c.id)) || [];

//     if (!ids.length) return [];

//     const groups: Array<{ service: Service; categories: Array<{ id: string; name: string }> }> = [];

//     allServices.forEach((svc) => {
//       const cats = (svc.categories || []).filter((cat) => ids.includes(cat.id));
//       if (cats.length) groups.push({ service: svc, categories: cats });
//     });

//     return groups;
//   }, [rawProfile, allServices]);

//   const onPick = async (projectId: string) => {
//     try {
//       setLoading(true);
//       const { startConversation } = await import("@/lib/chat");
//       const { conversationId } = await startConversation({
//         projectId,
//         contractorId,
//         text: "Здравствуйте! Хочу обсудить проект.",
//       });
//       setPickOpen(false);
//       router.push(`/dashboard/chat?c=${encodeURIComponent(conversationId)}`);
//     } catch (e) {
//       console.error("Error starting conversation:", e);
//       setPickOpen(false);
//     } finally {
//       setLoading(false);
//     }
//   };

//   if (loadingProfile) {
//     return (
//       <div className="flex items-center justify-center min-h-screen">
//         <div className="text-neutral-500">Загрузка профиля…</div>
//       </div>
//     );
//   }

//   if (!rawProfile || !normalized) {
//     return (
//       <div className="flex flex-col items-center justify-center min-h-screen gap-4">
//         <div className="text-neutral-600">Профиль не найден</div>
//         <Button onClick={() => router.back()}>Назад</Button>
//       </div>
//     );
//   }

//   const title = normalized.companyName || normalized.name || "Исполнитель";
//   const isClient = me?.role === "CLIENT";

//   // Город
//   const cityData = (rawProfile as any).city ?? (rawProfile as any).cityName;
//   const cityName =
//     typeof cityData === "string"
//       ? cityData
//       : (cityData?.nameRu || cityData?.nameEn || cityData?.slug || "");

//   /* ────────────────────────────────────────────────────────────
//      Источник аватара + фолбэки
//      ──────────────────────────────────────────────────────────── */
//   let avatarSrc: string | undefined = normalized.avatarUrl || undefined;

//   if (!avatarSrc && rawProfile.userId) {
//     const base = (process.env.NEXT_PUBLIC_API_URL || "http://185.47.167.143:3005").replace(/\/+$/, "");
//     avatarSrc = `${base}/api/v1/users/${rawProfile.userId}/avatar/download`;
//   }

//   if (!avatarSrc && portfolio[0]?.url) {
//     avatarSrc = makePublicUrl(portfolio[0].url) || portfolio[0].url;
//   }

//   const avatarIsPrivateDownload =
//     !!avatarSrc && /\/api\/v1\/users\/[^/]+\/avatar\/download/i.test(avatarSrc);

//   return (
//     <main className="mx-auto max-w-5xl p-6 space-y-8">
//       {/* Профиль */}
//       <section className="rounded-2xl border bg-white p-6">
//         <div className="flex flex-col md:flex-row gap-6">
//           {/* Аватар */}
//           <div className="relative h-32 w-32 overflow-hidden rounded-2xl bg-neutral-200 border">
//             {avatarSrc ? (
//               avatarIsPrivateDownload ? (
//                 <AuthImage src={avatarSrc} alt={title} className="object-cover w-full h-full" />
//               ) : (
//                 <Image
//                   src={avatarSrc}
//                   alt={title}
//                   fill
//                   sizes="128px"
//                   className="object-cover"
//                   unoptimized
//                 />
//               )
//             ) : (
//               <div className="flex h-full w-full items-center justify-center text-4xl text-neutral-400">
//                 🙂
//               </div>
//             )}
//           </div>

//           {/* Основная информация */}
//           <div className="flex-1 min-w-0">
//             <h1 className="text-3xl font-semibold mb-2">{title}</h1>

//             {cityName && (
//               <div className="flex items-center gap-2 text-neutral-600 mb-3">
//                 <span>📍</span>
//                 <span>{cityName}</span>
//               </div>
//             )}

//             {/* Статистика */}
//             <div className="flex flex-wrap gap-4 mb-4">
//               {typeof rawProfile.rating === "number" && (
//                 <div className="flex items-center gap-1">
//                   <span className="text-yellow-500">★</span>
//                   <span className="font-medium">{rawProfile.rating.toFixed(1)}</span>
//                   {typeof rawProfile.reviewsCount === "number" && rawProfile.reviewsCount > 0 && (
//                     <span className="text-sm text-neutral-500">
//                       ({rawProfile.reviewsCount}{" "}
//                       {rawProfile.reviewsCount === 1 ? "отзыв" : "отзывов"})
//                     </span>
//                   )}
//                 </div>
//               )}
//             </div>
            

//             {/* Кнопка "Написать" */}
//             {isClient && (
//               <Button onClick={() => setPickOpen(true)} disabled={loading} size="lg">
//                 {loading ? "Открываем…" : "Написать исполнителю"}
//               </Button>
//             )}
//             <div className="mt-2">
//   <FavoriteButton
//     id={contractorId}
//     kind="contractor"
//     initial={false}
//     size="sm"
//     invalidate={[["favorites", "contractors"]]}
//   />
// </div>
//           </div>
//         </div>

//         {/* О себе */}
//         {rawProfile.about && (
//           <div className="mt-6 pt-6 border-t">
//             <h2 className="text-xl font-semibold mb-3">О себе</h2>
//             <p className="text-neutral-700 whitespace-pre-wrap leading-relaxed">
//               {rawProfile.about}
//             </p>
//           </div>
//         )}

//         {/* Услуги (точно как в личном профиле) */}
//         <section className="rounded-3xl border bg-white p-6 shadow-sm mt-6">
//           <h2 className="text-3xl font-semibold mb-6">Услуги</h2>
//           {serviceGroups.length > 0 ? (
//             <div className="grid gap-10 md:grid-cols-2">
//               {serviceGroups.map((group) => (
//                 <div key={group.service.id}>
//                   <div className="mb-4 flex items-center gap-3">
//                     <span className="grid h-8 w-8 place-items-center rounded-xl border bg-white">
//                       <ServiceIcon slug={group.service.slug} name={group.service.name} />
//                     </span>
//                     <h3 className="text-xl font-medium">{group.service.name}</h3>
//                   </div>
//                   <div className="flex flex-wrap gap-3">
//                     {group.categories
//                       .slice()
//                       .sort((a, b) => a.name.localeCompare(b.name, "ru"))
//                       .map((cat) => (
//                         <Chip key={cat.id}>{cat.name}</Chip>
//                       ))}
//                   </div>
//                 </div>
//               ))}
//             </div>
//           ) : (
//             <div className="text-sm text-neutral-500">Услуги не указаны</div>
//           )}
//         </section>
//       </section>

//       {/* Портфолио */}
//       <section className="rounded-2xl border bg-white p-6">
//         <h2 className="text-xl font-semibold mb-4">Портфолио</h2>
//         {portfolio.length > 0 ? (
//           <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
//             {portfolio.map((att, i) => {
//               const src = att.publicUrl || att.url;
//               const url = src ? makePublicUrl(src) || src : undefined;
//               return (
//                 <figure
//                   key={att.id}
//                   className="relative aspect-square rounded-xl border bg-neutral-100 overflow-hidden"
//                 >
//                   {url ? (
//                     <img
//                       src={url}
//                       alt={att.filename || `Работа ${i + 1}`}
//                       className="h-full w-full object-cover"
//                       onError={(e) => {
//                         console.error(`❌ Portfolio image ${i + 1} failed:`, url);
//                         e.currentTarget.style.display = "none";
//                         const fallback = e.currentTarget.nextElementSibling as HTMLElement;
//                         if (fallback) fallback.style.zIndex = "0";
//                       }}
//                     />
//                   ) : null}
//                   <div
//                     className="absolute inset-0 flex flex-col items-center justify-center text-neutral-400 text-xs p-2"
//                     style={{ zIndex: url ? "-10" : "0" }}
//                   >
//                     <span className="text-2xl mb-1">📷</span>
//                     <span className="text-center break-words">
//                       {att.filename || "Нет фото"}
//                     </span>
//                   </div>
//                 </figure>
//               );
//             })}
//           </div>
//         ) : (
//           <div className="text-neutral-500 text-center py-8">
//             Пока нет фотографий в портфолио
//           </div>
//         )}
//       </section>
      


//       <ProjectPickerDialog
//         open={pickOpen}
//         onClose={() => setPickOpen(false)}
//         onPick={onPick}
//       />
//     </main>
//   );
// }


"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import ProjectPickerDialog from "@/components/contractor/ProjectPickerDialog";
import { useAuth } from "@/stores/auth";
import { api } from "@/lib/api";

import {
  getContractorProfile,
  getContractorAttachments,
  type PublicContractorProfile,
  type Attachment,
  makePublicUrl,
} from "@/lib/contractor";

import {
  normalizeContractorListItem,
  type ContractorListItem,
} from "@/lib/contractors";

import {
  Paintbrush,
  Hammer,
  Wrench,
  Briefcase,
  ToolCase,
  Image as Wallpaper,
} from "lucide-react";

import { fetchServices, type Service } from "@/lib/services";
import FavoriteButton from "@/components/FavoriteButton";
import { listFavoriteContractors } from "@/lib/favorites";

/* ───────────────────────── AuthImage ───────────────────────── */
function AuthImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt?: string;
  className?: string;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [err, setErr] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;

    (async () => {
      try {
        const res = await api.get(src, { responseType: "blob" });
        url = URL.createObjectURL(res.data);
        if (!cancelled) setBlobUrl(url);
      } catch (e) {
        setErr(e);
      }
    })();

    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [src]);

  if (err) {
    return <div className="w-full h-full grid place-items-center text-neutral-400">🙂</div>;
  }
  if (!blobUrl) {
    return <div className="w-full h-full bg-neutral-200 animate-pulse rounded-2xl" />;
  }
  return <img src={blobUrl} alt={alt} className={className} />;
}

/* ─────────────────────── helpers ─────────────────────── */
function ServiceIcon({ slug, name }: { slug?: string; name: string }) {
  const s = (slug || name || "").toLowerCase();
  if (s.includes("отдел") || s.includes("покра") || s.includes("шпак")) return <Paintbrush className="h-5 w-5" />;
  if (s.includes("столяр") || s.includes("монтаж") || s.includes("перегород")) return <Hammer className="h-5 w-5" />;
  if (s.includes("сантех") || s.includes("тех")) return <Wrench className="h-5 w-5" />;
  if (s.includes("окн") || s.includes("двер")) return <ToolCase className="h-5 w-5" />;
  if (s.includes("обои")) return <Wallpaper className="h-5 w-5" />;
  return <Briefcase className="h-5 w-5" />;
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-neutral-800 bg-white">
      {children}
    </span>
  );
}

/* ───────────────────── Page ───────────────────── */
export default function ContractorPublicPage() {
  const params = useParams();
  const router = useRouter();
  const { me } = useAuth();
  const contractorId = params.id as string;

  const [pickOpen, setPickOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  /* ---- ВСЕ ХУКИ ВЫШЕ ЛЮБЫХ EARLY RETURN ---- */

  // Профиль
  const { data: rawProfile, isLoading: loadingProfile } = useQuery<PublicContractorProfile>({
    queryKey: ["contractor", "public", contractorId],
    queryFn: () => getContractorProfile(contractorId),
    enabled: !!contractorId,
    staleTime: 60_000,
  });

  // Портфолио
  const { data: portfolio = [] } = useQuery<Attachment[]>({
    queryKey: ["contractor", "public", contractorId, "attachments"],
    queryFn: () => getContractorAttachments(contractorId),
    enabled: !!contractorId,
    staleTime: 60_000,
  });

  // Нормализация профиля
  const normalized: ContractorListItem | null = useMemo(() => {
    if (!rawProfile) return null;
    const enriched = { ...rawProfile, user: (rawProfile as any).user ?? undefined };
    return normalizeContractorListItem(enriched);
  }, [rawProfile]);

  // Справочник услуг
  const { data: allServices = [] } = useQuery<Service[]>({
    queryKey: ["services", "public-page"],
    queryFn: () => fetchServices({ active: true }),
    staleTime: 5 * 60_000,
    enabled: !!rawProfile,
  });

  // Группы категорий
  const serviceGroups = useMemo(() => {
    if (!rawProfile || !allServices.length) return [] as Array<{ service: Service; categories: Array<{ id: string; name: string }> }>;
    const ids: string[] =
      (rawProfile.categoryIds && rawProfile.categoryIds.length
        ? rawProfile.categoryIds
        : (rawProfile.categories || []).map((c) => c.id)) || [];
    if (!ids.length) return [];
    const groups: Array<{ service: Service; categories: Array<{ id: string; name: string }> }> = [];
    allServices.forEach((svc) => {
      const cats = (svc.categories || []).filter((cat) => ids.includes(cat.id));
      if (cats.length) groups.push({ service: svc, categories: cats });
    });
    return groups;
  }, [rawProfile, allServices]);

  // ИЗБРАННОЕ: проверка статуса (вызван ДО ранних return)
  const { data: favCons } = useQuery({
    queryKey: ["favorites", "contractors", "check", contractorId],
    queryFn: () => listFavoriteContractors({ take: 200 }),
    enabled: !!contractorId, // можно добавить && !!me?.id при необходимости
    staleTime: 30_000,
  });
  const isFav = !!favCons?.items?.some((c: any) => String(c.id) === String(contractorId));

  /* ------------- ранние возвраты ниже, после всех хуков ------------- */
  if (loadingProfile) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-neutral-500">Загрузка профиля…</div>
      </div>
    );
  }

  if (!rawProfile || !normalized) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <div className="text-neutral-600">Профиль не найден</div>
        <Button onClick={() => router.back()}>Назад</Button>
      </div>
    );
  }

  const title = normalized.companyName || normalized.name || "Исполнитель";
  const isClient = me?.role === "CLIENT";

  // Город
  const cityData = (rawProfile as any).city ?? (rawProfile as any).cityName;
  const cityName =
    typeof cityData === "string"
      ? cityData
      : (cityData?.nameRu || cityData?.nameEn || cityData?.slug || "");

  // Аватар + фолбэки
  let avatarSrc: string | undefined = normalized.avatarUrl || undefined;
  if (!avatarSrc && rawProfile.userId) {
    const base = (process.env.NEXT_PUBLIC_API_URL || "http://185.47.167.143:3005").replace(/\/+$/, "");
    avatarSrc = `${base}/api/v1/users/${rawProfile.userId}/avatar/download`;
  }
  if (!avatarSrc && portfolio[0]?.url) {
    avatarSrc = makePublicUrl(portfolio[0].url) || portfolio[0].url;
  }
  const avatarIsPrivateDownload = !!avatarSrc && /\/api\/v1\/users\/[^/]+\/avatar\/download/i.test(avatarSrc);

  // Чат
  const onPick = async (projectId: string) => {
    try {
      setLoading(true);
      const { startConversation } = await import("@/lib/chat");
      const { conversationId } = await startConversation({
        projectId,
        contractorId,
        text: "Здравствуйте! Хочу обсудить проект.",
      });
      setPickOpen(false);
      router.push(`/dashboard/chat?c=${encodeURIComponent(conversationId)}`);
    } catch (e) {
      console.error("Error starting conversation:", e);
      setPickOpen(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl p-6 space-y-8">
      {/* Профиль */}
      <section className="rounded-2xl border bg-white p-6">
        <div className="flex flex-col md:flex-row gap-6">
          {/* Аватар */}
          <div className="relative h-32 w-32 overflow-hidden rounded-2xl bg-neutral-200 border">
            {avatarSrc ? (
              avatarIsPrivateDownload ? (
                <AuthImage src={avatarSrc} alt={title} className="object-cover w-full h-full" />
              ) : (
                <Image
                  src={avatarSrc}
                  alt={title}
                  fill
                  sizes="128px"
                  className="object-cover"
                  unoptimized
                />
              )
            ) : (
              <div className="flex h-full w-full items-center justify-center text-4xl text-neutral-400">🙂</div>
            )}
          </div>

          {/* Основная информация */}
          <div className="flex-1 min-w-0">
            <h1 className="text-3xl font-semibold mb-2">{title}</h1>

            {cityName && (
              <div className="flex items-center gap-2 text-neutral-600 mb-3">
                <span>📍</span>
                <span>{cityName}</span>
              </div>
            )}

            {/* Статистика */}
            <div className="flex flex-wrap gap-4 mb-4">
              {typeof rawProfile.rating === "number" && (
                <div className="flex items-center gap-1">
                  <span className="text-yellow-500">★</span>
                  <span className="font-medium">{rawProfile.rating.toFixed(1)}</span>
                  {typeof rawProfile.reviewsCount === "number" && rawProfile.reviewsCount > 0 && (
                    <span className="text-sm text-neutral-500">
                      ({rawProfile.reviewsCount} {rawProfile.reviewsCount === 1 ? "отзыв" : "отзывов"})
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Кнопки */}
            {isClient && (
              <Button onClick={() => setPickOpen(true)} disabled={loading} size="lg">
                {loading ? "Открываем…" : "Написать исполнителю"}
              </Button>
            )}

            <div className="mt-2">
              <FavoriteButton
                key={`fav-${contractorId}-${isFav}`}
                id={contractorId}
                kind="contractor"
                initial={isFav}
                size="sm"
                invalidate={[["favorites", "contractors"], ["favorites", "projects"]]}
              />
            </div>
          </div>
        </div>

        {/* О себе */}
        {rawProfile.about && (
          <div className="mt-6 pt-6 border-t">
            <h2 className="text-xl font-semibold mb-3">О себе</h2>
            <p className="text-neutral-700 whitespace-pre-wrap leading-relaxed">{rawProfile.about}</p>
          </div>
        )}

        {/* Услуги */}
        <section className="rounded-3xl border bg-white p-6 shadow-sm mt-6">
          <h2 className="text-3xl font-semibold mb-6">Услуги</h2>
          {serviceGroups.length > 0 ? (
            <div className="grid gap-10 md:grid-cols-2">
              {serviceGroups.map((group) => (
                <div key={group.service.id}>
                  <div className="mb-4 flex items-center gap-3">
                    <span className="grid h-8 w-8 place-items-center rounded-xl border bg-white">
                      <ServiceIcon slug={group.service.slug} name={group.service.name} />
                    </span>
                    <h3 className="text-xl font-medium">{group.service.name}</h3>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {group.categories
                      .slice()
                      .sort((a, b) => a.name.localeCompare(b.name, "ru"))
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
      </section>

      {/* Портфолио */}
      <section className="rounded-2xl border bg-white p-6">
        <h2 className="text-xl font-semibold mb-4">Портфолио</h2>
        {portfolio.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {portfolio.map((att, i) => {
              const src = att.publicUrl || att.url;
              const url = src ? makePublicUrl(src) || src : undefined;
              return (
                <figure key={att.id} className="relative aspect-square rounded-xl border bg-neutral-100 overflow-hidden">
                  {url ? (
                    <img
                      src={url}
                      alt={att.filename || `Работа ${i + 1}`}
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        console.error(`❌ Portfolio image ${i + 1} failed:`, url);
                        (e.currentTarget as HTMLImageElement).style.display = "none";
                        const fallback = e.currentTarget.nextElementSibling as HTMLElement;
                        if (fallback) fallback.style.zIndex = "0";
                      }}
                    />
                  ) : null}
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center text-neutral-400 text-xs p-2"
                    style={{ zIndex: url ? "-10" : "0" }}
                  >
                    <span className="text-2xl mb-1">📷</span>
                    <span className="text-center break-words">{att.filename || "Нет фото"}</span>
                  </div>
                </figure>
              );
            })}
          </div>
        ) : (
          <div className="text-neutral-500 text-center py-8">Пока нет фотографий в портфолио</div>
        )}
      </section>

      <ProjectPickerDialog open={pickOpen} onClose={() => setPickOpen(false)} onPick={onPick} />
    </main>
  );
}
