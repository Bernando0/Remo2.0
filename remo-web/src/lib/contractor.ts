import { api } from "@/lib/api";

export async function getMyContractor() {
    const { data } = await api.get("/api/v1/contractors/me");
    return data;
}

export async function updateMyContractor(payload: { fullName?: string; city?: string; description?: string; categoryIds?: string[] }) {
    const { data } = await api.patch("/api/v1/contractors/me", payload);
    return data;
}

export async function listMyPortfolio() {
    const { data } = await api.get("/api/v1/contractors/me/attachments");
    return data;
}

export async function presignPortfolio(mime: string, sizeBytes: number, ext?: string) {
    const { data } = await api.post("/api/v1/contractors/me/attachments/presign", { mime, sizeBytes, ext });
    return data as { uploadUrl: string; headers: Record<string,string>; objectKey: string; url: string };
}

// удобный one-shot
export async function uploadPortfolio(file: File) {
    const p = await presignPortfolio(file.type, file.size);
    await fetch(p.uploadUrl, { method: "PUT", headers: p.headers, body: file });
    const reg = await api.post("/api/v1/contractors/me/attachments", {
        objectKey: p.objectKey,
        url: p.url,
        mime: file.type,
        sizeBytes: file.size,
        caption: file.name,
    });
    return reg.data;
}

export async function deletePortfolio(id: string) {
    const { data } = await api.delete(`/api/v1/contractors/me/attachments/${id}`);
    return data;
}

export async function listMyReviews(page = 1, limit = 20) {
    const { data } = await api.get(`/api/v1/contractors/me/reviews`, { params: { page, limit } });
    return data as { data: any[]; total: number; page: number; limit: number; avgRating: number | null };
}
