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

export async function updateProject(id: string, data: any) {
    const res = await api.patch(`/api/v1/projects/${id}`, data);
    return res.data;
}

export async function listMyProjects(params: { status?: string; city?: string; page?: number; limit?: number }) {
    const { data } = await api.get("/api/v1/projects", { params: { mine: 1, ...params } });
    return data;
}

export async function deleteAttachment(projectId: string, attachmentId: string) {
    const { data } = await api.delete(`/api/v1/projects/${projectId}/attachments/${attachmentId}`);
    return data;
}

export async function setCoverAttachment(projectId: string, attachmentId: string, isCover: boolean) {
    const { data } = await api.patch(`/api/v1/projects/${projectId}/attachments/${attachmentId}`, { isCover });
    return data;
}
