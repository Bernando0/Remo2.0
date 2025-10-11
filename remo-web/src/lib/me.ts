import { api } from "./api";

export async function getMe() {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/auth/me`, {
        credentials: 'include', // если куки
        headers: { Authorization: `Bearer ${localStorage.getItem('accessToken')}` },
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
}

export async function updateProfile(payload: { name?: string; city?: string }) {
    const { data } = await api.patch("/api/v1/auth/me", payload);
    return data;
}

export async function changePassword(payload: { oldPassword: string; newPassword: string }) {
    const { data } = await api.post("/api/v1/auth/change-password", payload);
    return data;
}
