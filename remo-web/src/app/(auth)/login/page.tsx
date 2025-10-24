"use client";

import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useAuth } from "@/stores/auth";

const schema = z.object({
  email: z.string().email("Неверный email"),
  password: z.string().min(8, "Минимум 8 символов"),
});
type FormData = z.infer<typeof schema>;

export default function LoginPage() {
  const router = useRouter();
  const { login, loading, accessToken, me } = useAuth();
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ 
    resolver: zodResolver(schema) 
  });

  const onSubmit = async (data: FormData) => {
    try {
      console.log("🔐 Attempting login...", data.email);
      await login(data);
      
      // Проверяем, что токен сохранился
      const state = useAuth.getState();
      console.log("✅ Login complete. Token:", state.accessToken);
      console.log("✅ Me:", state.me);
      
      toast.success("Добро пожаловать!");
      router.replace("/dashboard");
    } catch (e: any) {
      console.error("❌ Login error:", e);
      const msg = e?.response?.data?.message ?? e?.message ?? "Ошибка входа";
      toast.error(msg);
    }
  };

  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-semibold mb-4">Вход</h1>
      
      {/* DEBUG INFO */}
      {process.env.NODE_ENV === "development" && (
        <div className="mb-4 p-2 bg-gray-100 rounded text-xs">
          <div>Token: {accessToken ? "✅ Есть" : "❌ Нет"}</div>
          <div>User: {me?.name || "❌ Нет"}</div>
        </div>
      )}
      
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        <div>
          <Input placeholder="Email" {...register("email")} />
          {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
        </div>
        
        <div>
          <Input type="password" placeholder="Пароль" {...register("password")} />
          {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
        </div>
        
        <Button disabled={loading} className="w-full">
          {loading ? "Входим…" : "Войти"}
        </Button>
      </form>
      
      <p className="text-sm mt-4">
        Нет аккаунта? <a className="underline" href="/register">Зарегистрироваться</a>
      </p>
    </main>
  );
}