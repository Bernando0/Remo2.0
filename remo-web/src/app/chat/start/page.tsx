"use client";
import { useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { toast } from "sonner";

export default function ChatStart() {
    const sp = useSearchParams();
    const router = useRouter();
    useEffect(() => {
        const projectId = sp.get("projectId");
        if (!projectId) { toast.error("projectId отсутствует"); return; }
        api.post(`/api/v1/conversations/${projectId}/contact`)
            .then(r => router.replace(`/chat/${r.data.id}`))
            .catch(e => toast.error(e?.response?.data?.message ?? "Не удалось открыть чат"));
    }, []);
    return <div className="p-6">Открываем чат…</div>;
}
