import { api } from "./api";

export type Attachment = {
    id: string; url: string; caption?: string | null; isCover: boolean; sortOrder: number;
};

export async function getProject(id: string) {
    const { data } = await api.get(`/api/v1/projects/${id}`);
    return data;
}
export async function listAttachments(projectId: string): Promise<Attachment[]> {
    const { data } = await api.get(`/api/v1/projects/${projectId}/attachments`);
    return data;
}
export async function presign(projectId: string, mime: string, sizeBytes: number, ext?: string) {
    const { data } = await api.post(`/api/v1/uploads/presign`, { projectId, mime, sizeBytes, ext });
    return data as { uploadUrl: string; objectKey: string; url: string; headers: Record<string,string> };
}
export async function registerAttachment(projectId: string, payload: any) {
    const { data } = await api.post(`/api/v1/projects/${projectId}/attachments`, payload);
    return data;
}
