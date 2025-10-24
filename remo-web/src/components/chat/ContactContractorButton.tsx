"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { startConversation, sendMessage } from "@/lib/chat";

export function ContactContractorButton({
  projectId,
  contractorId,
  firstText = "Здравствуйте! Хочу обсудить проект.",
  sendFirstMessage = true,     // можно выключить автосообщение
}: {
  projectId: string;
  contractorId: string;
  firstText?: string;
  sendFirstMessage?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const onClick = async () => {
    try {
      setLoading(true);

      const { conversationId } = await startConversation({
        projectId,
        contractorId,
        text: firstText.trim(),
      });

      if (sendFirstMessage && firstText.trim()) {
        await sendMessage(conversationId, firstText.trim());
      }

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
