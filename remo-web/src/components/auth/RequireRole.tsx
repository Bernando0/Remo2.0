"use client";
import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/stores/auth";

export default function RequireRole({
  allow, children, redirectTo = "/login",
}: { allow: Array<"CLIENT"|"CONTRACTOR"|"ADMIN">; children: ReactNode; redirectTo?: string }) {
  const { me, accessToken } = useAuth((s) => ({ me: s.me, accessToken: s.accessToken }));
  const router = useRouter();

  useEffect(() => {
    if (!accessToken) router.replace(redirectTo);
    else if (me && me.role && !allow.includes(me.role)) router.replace(redirectTo);
  }, [me, accessToken, allow, router, redirectTo]);

  if (!accessToken || !me) return <div className="p-6">Загрузка…</div>;
  if (me.role && !allow.includes(me.role)) return null;
  return <>{children}</>;
}
