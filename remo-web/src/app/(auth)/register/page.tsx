"use client";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, setAccessToken } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

const schema = z.object({
    email: z.string().email(),
    password: z.string().min(8),
    role: z.enum(["CLIENT", "CONTRACTOR"]),
    name: z.string().min(2),
    city: z.string().min(2),
});
type FormData = z.infer<typeof schema>;

export default function RegisterPage() {
    const router = useRouter();
    const { register, handleSubmit, setValue, watch, formState: { isSubmitting } } =
        useForm<FormData>({ resolver: zodResolver(schema), defaultValues: { role: "CLIENT" } });

    const onSubmit = async (data: FormData) => {
        try {
            const res = await api.post("/api/v1/auth/register", data);
            setAccessToken(res.data.accessToken);
            toast.success("Аккаунт создан");
            router.replace("/dashboard");
        } catch (e: any) {
            toast.error(e?.response?.data?.message ?? "Ошибка регистрации");
        }
    };

    return (
        <main className="mx-auto max-w-md p-6">
            <h1 className="text-2xl font-semibold mb-4">Регистрация</h1>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
                <Input placeholder="Имя" {...register("name")} />
                <Input placeholder="Город" {...register("city")} />
                <Input placeholder="Email" {...register("email")} />
                <Input type="password" placeholder="Пароль" {...register("password")} />
                <div>
                    <label className="text-sm mb-1 block">Роль</label>
                    <Select value={watch("role")} onValueChange={(v) => setValue("role", v as any)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="CLIENT">Клиент</SelectItem>
                            <SelectItem value="CONTRACTOR">Исполнитель</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <Button disabled={isSubmitting} className="w-full">Создать</Button>
            </form>
            <p className="text-sm mt-4">
                Уже есть аккаунт? <a className="underline" href="/login">Войти</a>
            </p>
        </main>
    );
}
