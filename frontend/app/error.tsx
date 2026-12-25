"use client";

import { Bug } from "lucide-react";
import { Button, Message } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <Message icon={Bug} title="This page crashed" action={<Button variant="primary" onClick={reset}>Reload it</Button>}>Your saved data is safe. Reload the page, and if it happens again go back to home.</Message>;
}
