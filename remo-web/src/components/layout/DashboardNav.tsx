"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useState } from "react";

export default function DashboardNav() {
  const router = useRouter();
  const [category, setCategory] = useState("all");
  const [city, setCity] = useState("all");
  const [search, setSearch] = useState("");

  return (
    <header className="bg-neutral-50 sticky top-0 z-50 md:ml-[280px]">
      <nav className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
        {/* Логотип и фильтры */}
        <div className="flex items-center gap-4 flex-1 min-w-0">

          {/* Фильтры и поиск */}
          {/* <div className="flex items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-xs">
              <Input
                type="text"
                placeholder="Поиск по проектам..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-3 pr-2 text-sm"
              />
            </div>

            <select
              className="border rounded-lg px-3 py-2 text-sm text-neutral-700 bg-white cursor-pointer"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="all">Все категории</option>
              <option value="design">Дизайн</option>
              <option value="repair">Ремонт</option>
              <option value="engineering">Инженерия</option>
            </select>

            <select
              className="border rounded-lg px-3 py-2 text-sm text-neutral-700 bg-white cursor-pointer"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            >
              <option value="all">Все города</option>
              <option value="almaty">Алматы</option>
              <option value="astana">Астана</option>
              <option value="shymkent">Шымкент</option>
            </select>
          </div> */}
        </div>

        {/* Кнопка "Создать проект" */}
        <Button
          onClick={() => router.push("/projects/new")}
          className="bg-black text-white px-4 py-2 rounded-lg hover:bg-black/80 transition whitespace-nowrap"
        >
          Создать проект
        </Button>
      </nav>
    </header>
  );
}
