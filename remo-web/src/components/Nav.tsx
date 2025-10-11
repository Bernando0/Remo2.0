"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getAccessToken, setAccessToken } from "@/lib/api";

export default function Nav() {
    const [mounted, setMounted] = useState(false);
    const [authed, setAuthed] = useState(false);

    useEffect(() => {
        setAuthed(!!getAccessToken());
        setMounted(true);
    }, []);

    // Пока не смонтировалось — отдаем нейтральный, детерминированный HTML.
    if (!mounted) {
        return (
            <header className="bg-white border-b">
                <nav className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
                    <Link href="/" className="font-semibold">Remo</Link>
                    <div className="flex items-center gap-4" />
                </nav>
            </header>
        );
    }

    return (
        <header className="bg-white border-b">
            <nav className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
                <Link href="/" className="font-semibold">Remo</Link>
                <div className="flex items-center gap-4">
                    {authed ? (
                        <>
                            <Link href="/dashboard">Кабинет</Link>
                            <button
                                onClick={() => { setAccessToken(undefined); location.href = "/"; }}
                                className="text-red-600"
                            >
                                Выйти
                            </button>
                        </>
                    ) : (
                        <>
                            <Link href="/login">Войти</Link>
                            <Link href="/register" className="underline">Регистрация</Link>
                        </>
                    )}
                </div>
            </nav>
        </header>
    );
}
