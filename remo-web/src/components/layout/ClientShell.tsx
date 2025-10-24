"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";

export default function ClientShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const hideSidebar =
    pathname?.startsWith("/login") ||
    pathname?.startsWith("/register") ||
    pathname === "/auth" ||
    pathname?.startsWith("/auth/");

  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Сайдбар появляется только после mount → нет рассинхронизации с SSR */}
      {mounted && !hideSidebar && <Sidebar />}

      {/* Чтобы не было расхождений, padding добавляем тоже только после mount */}
      <main className={mounted && !hideSidebar ? "md:pl-[280px]" : ""}>
        <div className="mx-auto max-w-[1500px] px-6 py-6">{children}</div>
      </main>
    </div>
  );
}
