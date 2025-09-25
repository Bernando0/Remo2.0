"use client";
import { useEffect, useState } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { fetchCategories, type Category } from "@/lib/categories";
import { api } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const schema = z.object({
    title: z.string().min(5),
    description: z.string().min(20),
    categories: z.array(z.string()).min(1),
    placeType: z.enum(["apartment","office","shop","house","other"]),
    areaM2: z.coerce.number().int().positive().optional(),
    budgetMin: z.coerce.number().int().nonnegative().optional(),
    budgetMax: z.coerce.number().int().optional(),
    city: z.string().min(2),
});
type FormData = z.infer<typeof schema>;

export default function NewProjectPage() {
    const [cats, setCats] = useState<Category[]>([]);
    const { register, handleSubmit, setValue, watch, formState: { isSubmitting } } =
        useForm<FormData>({ resolver: zodResolver(schema), defaultValues: { placeType: "apartment" } });

    useEffect(() => { fetchCategories().then(setCats); }, []);

    const onSubmit = async (data: FormData) => {
        try {
            const res = await api.post("/api/v1/projects", data);
            toast.success("Проект создан");
            location.href = `/projects/${res.data.id}`;
        } catch (e: any) {
            toast.error(e?.response?.data?.message ?? "Ошибка создания проекта");
        }
    };

    const selected = watch("categories") || [];
    const toggleCat = (id: string) => {
        const set = new Set(selected);
        set.has(id) ? set.delete(id) : set.add(id);
        setValue("categories", Array.from(set));
    };

    return (
        <main className="mx-auto max-w-2xl p-6 space-y-4">
            <h1 className="text-2xl font-semibold">Новый проект</h1>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
                <Input placeholder="Заголовок" {...register("title")} />
                <Textarea placeholder="Описание задачи" rows={5} {...register("description")} />
                <Input placeholder="Город" {...register("city")} />
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {cats.map(c => (
                        <button
                            type="button"
                            key={c.id}
                            onClick={() => toggleCat(c.id)}
                            className={`px-3 py-2 rounded-xl border ${selected.includes(c.id) ? "bg-black text-white" : "bg-white"}`}
                        >
                            {c.name}
                        </button>
                    ))}
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                    <select className="h-10 rounded-md border px-3" {...register("placeType")}>
                        <option value="apartment">Квартира</option>
                        <option value="house">Дом</option>
                        <option value="office">Офис</option>
                        <option value="shop">Коммерция</option>
                        <option value="other">Другое</option>
                    </select>
                    <Input type="number" placeholder="Площадь (м²)" {...register("areaM2")} />
                    <Input type="number" placeholder="Бюджет от" {...register("budgetMin")} />
                    <Input type="number" placeholder="Бюджет до" {...register("budgetMax")} />
                </div>
                <Button disabled={isSubmitting}>Создать</Button>
            </form>
        </main>
    );
}
