"use client";
import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useParams } from "next/navigation";
import { getAccessToken } from "@/lib/api";
import { Button } from "@/components/ui/button";

type Msg = { id: string; text?: string; createdAt: string; senderId: string };

export default function ChatPage() {
    const { conversationId } = useParams<{ conversationId: string }>();
    const [messages, setMessages] = useState<Msg[]>([]);
    const [text, setText] = useState("");
    const socketRef = useRef<Socket>();

    useEffect(() => {
        const token = getAccessToken()!;
        const s = io(`${process.env.NEXT_PUBLIC_API_URL}/ws`, { auth: { token } });
        socketRef.current = s;

        s.on(`message:new:${conversationId}`, (msg: Msg) => setMessages((m) => [...m, msg]));
        return () => { s.disconnect(); };
    }, [conversationId]);

    const send = () => {
        if (!text.trim()) return;
        socketRef.current?.emit("message:send", { conversationId, text });
        setText("");
    };

    return (
        <main className="p-6 flex flex-col gap-3">
            <div className="flex-1 min-h-[50vh] border rounded-xl p-3 overflow-auto bg-white">
                {messages.map((m) => (
                    <div key={m.id} className="text-sm py-1">
                        <span className="text-neutral-500">{new Date(m.createdAt).toLocaleTimeString()} · </span>
                        {m.text}
                    </div>
                ))}
            </div>
            <div className="flex gap-2">
                <input className="flex-1 h-10 rounded-md border px-3" value={text} onChange={(e) => setText(e.target.value)} placeholder="Сообщение..." />
                <Button onClick={send}>Отправить</Button>
            </div>
        </main>
    );
}
