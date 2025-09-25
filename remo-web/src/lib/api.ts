import axios from "axios";

export const api = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL,
    withCredentials: true,
});

// простейшее хранение токена (для MVP)
// в проде: httpOnly refresh cookie + silent refresh
export function setAccessToken(token?: string) {
    if (!globalThis?.localStorage) return;
    if (!token) localStorage.removeItem("accessToken");
    else localStorage.setItem("accessToken", token);
}

export function getAccessToken(): string | null {
    if (!globalThis?.localStorage) return null;
    return localStorage.getItem("accessToken");
}

api.interceptors.request.use((config) => {
    const token = getAccessToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});
