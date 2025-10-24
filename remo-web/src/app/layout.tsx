import type { Metadata } from "next";
import "./globals.css";
import Providers from "@/lib/query";
import Nav from "@/components/Nav";
import layout from "@/app/dashboard/layout"
import ClientShell from "@/components/layout/ClientShell";

export const metadata: Metadata = {
    title: "Remo",
    description: "Подбор подрядчиков: ремонт/стройка",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="ru">
        <body className="min-h-dvh bg-neutral-50 text-neutral-900">
        <Providers>
            
            <Nav />
            <ClientShell>{children}</ClientShell>
        </Providers>
        </body>
        </html>
    );
}
