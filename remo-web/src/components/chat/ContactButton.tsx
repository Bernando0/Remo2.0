// src/components/chat/ContactButton.tsx
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import ContactDialog from "./ContactDialog";

type Props =
  | {
      mode: "contractor";
      projectId: string;
    }
  | {
      mode: "client";
      projectId: string;
      contractorId: string;
    };

export function ContactButton(props: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>Связаться</Button>

      {props.mode === "contractor" ? (
        <ContactDialog
          mode="contractor"
          projectId={props.projectId}
          open={open}
          onOpenChange={setOpen}
        />
      ) : (
        <ContactDialog
          mode="client"
          projectId={props.projectId}
          contractorId={(props as Extract<Props, { mode: "client" }>).contractorId}
          open={open}
          onOpenChange={setOpen}
        />
      )}
    </>
  );
}