// src/components/chat/ContactDialog.tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { startConversation, contactByProject, sendMessage } from "@/lib/chat";
import { Button } from "@/components/ui/button";
import { useProjectActivity } from "@/stores/projectActivity";

function SimpleDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center"
      aria-modal
      role="dialog"
    >
      <div
        className="absolute inset-0 bg-black/40"
        onClick={() => onOpenChange(false)}
      />
      <div className="relative w-[92%] max-w-md rounded-xl bg-white p-4 shadow-lg">
        <div className="mb-2">
          <h3 className="text-lg font-semibold">{title}</h3>
          {description ? (
            <p className="text-sm text-neutral-500">{description}</p>
          ) : null}
        </div>
        {children}
      </div>
    </div>
  );
}

type Props =
  | {
      mode: "contractor";
      projectId: string;
      open: boolean;
      onOpenChange: (v: boolean) => void;
    }
  | {
      mode: "client";
      projectId: string;
      contractorId: string;
      open: boolean;
      onOpenChange: (v: boolean) => void;
    };

export default function ContactDialog(props: Props) {
  const router = useRouter();
  const qc = useQueryClient();
  const { markAsContacted } = useProjectActivity();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSend() {
    const payload = text.trim();
    if (!payload) {
      toast.error("Напишите сообщение");
      return;
    }

    try {
      setLoading(true);
      let conversationId: string;

      if (props.mode === "client") {
        // Клиент создаёт диалог и сразу шлёт текст
        const { conversationId: id } = await startConversation({
          projectId: props.projectId,
          contractorId: (props as any).contractorId,
          text: payload,
        });
        conversationId = id;
      } else {
        // Исполнитель создаёт диалог, потом шлёт первое сообщение
        const { conversationId: id } = await contactByProject(props.projectId);
        conversationId = id;
        await sendMessage(conversationId, payload);
      }

      // Отмечаем проект как contacted
      markAsContacted(props.projectId);

      // Инвалидируем список диалогов
      qc.invalidateQueries({ queryKey: ["chat", "conversations"] });

      toast.success("Сообщение отправлено");
      props.onOpenChange(false);
      setText("");
      router.push(`/dashboard/chat?c=${encodeURIComponent(conversationId)}`);
    } catch (e) {
      console.error(e);
      toast.error("Не удалось отправить сообщение");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SimpleDialog
      open={props.open}
      onOpenChange={(v) => !loading && props.onOpenChange(v)}
      title="Напишите первое сообщение"
      description="Мы создадим диалог и откроем его после отправки."
    >
      <textarea
        className="mt-1 min-h-[120px] w-full resize-y rounded-md border border-neutral-200 p-3 text-sm outline-none focus:ring-2 focus:ring-neutral-800"
        placeholder="Здравствуйте! Хочу обсудить проект…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={loading}
      />
      <div className="mt-3 flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => props.onOpenChange(false)}
          disabled={loading}
        >
          Отмена
        </Button>
        <Button onClick={onSend} disabled={loading || !text.trim()}>
          {loading ? "Отправляем…" : "Отправить"}
        </Button>
      </div>
    </SimpleDialog>
  );
}