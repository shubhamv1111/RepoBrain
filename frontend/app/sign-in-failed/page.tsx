"use client";

import { UserRoundX } from "lucide-react";
import { SignInButton } from "@/components/shell/Account";
import { Message } from "@/components/ui";

export default function SignInFailedPage() {
  return (
    <Message icon={UserRoundX} title="Sign-in did not finish" action={<SignInButton variant="primary" returnTo="/">Try again</SignInButton>}>
      It was cancelled, or the other site did not answer as expected. Nothing you added is lost.
    </Message>
  );
}
