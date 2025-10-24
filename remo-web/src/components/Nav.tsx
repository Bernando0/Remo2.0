"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/stores/auth"; // ← ZUSTAND

export default function Nav() {
  const [mounted, setMounted] = useState(false);
  const { accessToken, logout } = useAuth(); // ← токен и экшен из стора
  const authed = !!accessToken;

  useEffect(() => setMounted(true), []);

  // Пока не смонтировалось — детерминированный HTML без зависимости от клиента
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
                onClick={() => { logout(); location.href = "/"; }}
                className="text-red-600"
              >
                Выйти
              </button>
            </>
          ) : (
            <>
              <Link href="/login">Ищу работу</Link>
              <Link href="/login">Создать проект</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
