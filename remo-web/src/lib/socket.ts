// src/lib/socket.ts
import { io, Socket } from "socket.io-client";
import { getAccessTokenSafe } from "./auth-token";

const baseURL = (process.env.NEXT_PUBLIC_WS_URL || process.env.NEXT_PUBLIC_API_URL || "http://185.47.167.143:3005").replace(/\/+$/, "");

let socket: Socket | null = null;

export function connectSocket() {
  const token = getAccessTokenSafe();
  if (socket?.connected) return socket;

  socket = io(baseURL, {
    transports: ["websocket"],
    // для socket.io 4.x – так удобнее:
    auth: { token },           // сервер читает из socket.handshake.auth.token
    // если сервер ждёт в Query:
    // query: { token },
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
  });

  socket.on("connect", () => console.log("WS connected", socket?.id));
  socket.on("connect_error", (err) => console.error("WS connect_error", err?.message || err));
  socket.on("disconnect", (reason) => console.warn("WS disconnected", reason));

  return socket;
}

export function getSocket() {
  return socket ?? connectSocket();
}
