"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/stores/auth";

export default function GuestNav() {
  const [mounted, setMounted] = useState(false);
  const { accessToken } = useAuth();
  const authed = !!accessToken;

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <header className="bg-neutral-50 sticky top-0 z-50 md:ml-[280px]">
        <nav className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-4" />
        </nav>
      </header>
    );
  }

  return (
    <header className="bg-neutral-50 sticky top-0 z-50 md:ml-[280px]">
      <nav className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/" className="font-semibold text-lg"></Link>
        <div className="flex items-center gap-4 text-sm">
          {!authed && (
            <>
              <Link href="/login" className="hover:text-black/80 transition">Ищу работу</Link>
              <Link
                href="/login"
                className="rounded-lg bg-black text-white px-3 py-1.5 hover:bg-black/80 transition"
              >
                Создать проект
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
