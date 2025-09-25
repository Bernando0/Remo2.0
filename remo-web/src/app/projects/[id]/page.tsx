"use client";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getProject, listAttachments, presign, registerAttachment } from "@/lib/projects";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function ProjectPage() {
    const { id } = useParams<{ id: string }>();
    const qc = useQueryClient();

    const { data: project } = useQuery({ queryKey: ["project", id], queryFn: () => getProject(id) });
    const { data: attachments } = useQuery({ queryKey: ["attachments", id], queryFn: () => listAttachments(id) });

    const uploadMut = useMutation({
        mutationFn: async (file: File) => {
            const p = await presign(id, file.type, file.size);
            await fetch(p.uploadUrl, { method: "PUT", headers: p.headers, body: file });
            await registerAttachment(id, { objectKey: p.objectKey, url: p.url, mime: file.type, sizeBytes: file.size, caption: file.name, isCover: attachments?.length ? false : true });
        },
        onSuccess: () => { toast.success("Фото добавлено"); qc.invalidateQueries({ queryKey: ["attachments", id] }); },
        onError: (e: any) => toast.error(e?.message ?? "Не удалось загрузить фото"),
    });

    if (!project) return <div className="p-6">Загрузка…</div>;

    return (
        <main className="p-6 space-y-5">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-semibold">{project.title}</h1>
                    <p className="text-neutral-600">{project.city}</p>
                </div>
                <a className="underline" href={`/chat/start?projectId=${id}`}>Написать клиенту/исполнителю</a>
            </div>

            <section>
                <h2 className="font-medium mb-2">Фото</h2>
                <div className="flex gap-2 flex-wrap">
                    {attachments?.map(a => (
                        <figure key={a.id} className="w-40">
                            <img src={a.url} alt={a.caption ?? ""} className="h-28 w-40 object-cover rounded-lg border" />
                            <figcaption className="text-xs mt-1 truncate">{a.caption}</figcaption>
                        </figure>
                    ))}
                </div>
                <div className="mt-3">
                    <input type="file" accept="image/*" onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadMut.mutate(f);
                    }} />
                </div>
            </section>
        </main>
    );
}
