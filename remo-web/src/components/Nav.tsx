"use client";
import Link from "next/link";
import { getAccessToken, setAccessToken } from "@/lib/api";

export default function Nav() {
    const authed = !!getAccessToken();
    return (
        <header className="bg-white text-black border-b">
            <nav className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
                <Link href="/" className="font-semibold">Remo</Link>
                <div className="flex items-center gap-4">
                    {authed ? (
                        <>
                            <Link href="/dashboard">Кабинет</Link>
                            <button onClick={() => { setAccessToken(undefined); location.href="/"; }} className="text-red-600">Выйти</button>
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
