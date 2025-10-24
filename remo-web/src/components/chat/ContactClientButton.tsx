// src/components/chat/ContactClientButton.tsx
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { contactByProject, sendMessage } from "@/lib/chat";
import { useProjectActivity } from "@/stores/projectActivity";

export function ContactClientButton({
  projectId,
  firstText = "Здравствуйте! Готов обсудить ваш проект.",
  sendFirstMessage = false,
}: {
  projectId: string;
  firstText?: string;
  sendFirstMessage?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const { markAsContacted } = useProjectActivity();

  const onClick = async () => {
    try {
      setLoading(true);

      const { conversationId } = await contactByProject(projectId);

      if (sendFirstMessage && firstText.trim()) {
        await sendMessage(conversationId, firstText.trim());
      }

      // Отмечаем проект как contacted
      markAsContacted(projectId);

      toast.success("Чат открыт");
      router.push(`/dashboard/chat?c=${encodeURIComponent(conversationId)}`);
    } catch (e) {
      console.error(e);
      toast.error("Не удалось открыть чат");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button onClick={onClick} disabled={loading}>
      {loading ? "Открываем…" : "Связаться"}
    </Button>
  );
}