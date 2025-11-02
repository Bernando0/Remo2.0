"use client";

import { useAuth } from "@/stores/auth";
import GuestNav from "./layout/GuestNav";
import DashboardNav from "./layout/DashboardNav";

export default function Nav() {
  const { me, accessToken } = useAuth();

  if (!accessToken || !me) return <GuestNav />;

  // Только для клиента — показываем расширенную навигацию
  if (me.role === "CLIENT") return <DashboardNav />;

  // Для исполнителей — обычная шапка
  return <GuestNav />;
}
