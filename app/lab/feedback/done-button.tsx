"use client";

import { useTransition } from "react";
import { Check } from "lucide-react";
import { s } from "@/lib/strings";
import { deleteFeedback } from "./actions";

export function DoneButton({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (window.confirm(s.feedbackInbox.confirmDone)) start(() => deleteFeedback(id));
      }}
      className="ml-auto inline-flex min-h-10 items-center gap-1 rounded-full px-4 text-sm font-semibold ring-1 ring-line"
    >
      <Check size={16} /> {s.feedbackInbox.done}
    </button>
  );
}
