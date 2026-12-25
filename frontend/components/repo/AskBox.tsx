"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, inputClass } from "@/components/ui";
import { askHref, cn } from "@/lib/utils";

/** A question field that continues in Chat. */
export default function AskBox({ repoId, placeholder, prefix = "" }: { repoId: string; placeholder: string; prefix?: string }) {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (question.trim()) router.push(askHref(repoId, prefix + question.trim())); }}>
      <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={1000} placeholder={placeholder} aria-label={placeholder} className={cn(inputClass, "min-w-0")} />
      <Button type="submit" className="h-10" disabled={!question.trim()}>Ask</Button>
    </form>
  );
}
