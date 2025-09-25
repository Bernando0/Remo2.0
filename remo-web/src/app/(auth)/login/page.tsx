"use client";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, setAccessToken } from "@/lib/api";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const schema = z.object({
    email: z.string().email(),
    password: z.string().min(8),
});

type FormData = z.infer<typeof schema>;

export default function LoginPage() {
    const router = useRouter();
    const { register, handleSubmit, formState: { isSubmitting } } = useForm<FormData>({
        resolver: zodResolver(schema),
    });

    const onSubmit = async (data: FormData) => {
        try {
            const res = await api.post("/api/v1/auth/login", data);
            setAccessToken(res.data.accessToken);
            toast.success("Добро пожаловать!");
            router.replace("/dashboard");
        } catch (e: any) {
            toast.error(e?.response?.data?.message ?? "Ошибка входа");
        }
    };

    return (
        <main className="mx-auto max-w-md p-6">
            <h1 className="text-2xl font-semibold mb-4">Вход</h1>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
                <Input placeholder="Email" {...register("email")} />
                <Input type="password" placeholder="Пароль" {...register("password")} />
                <Button disabled={isSubmitting} className="w-full">Войти</Button>
            </form>
            <p className="text-sm mt-4">
                Нет аккаунта? <a className="underline" href="/register">Зарегистрироваться</a>
            </p>
        </main>
    );
}
