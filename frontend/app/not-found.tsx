import Link from "next/link";
import { Message } from "@/components/ui";

export default function NotFound() {
  return <Message title="Page not found" action={<Link href="/" className="text-sm font-medium text-brand hover:underline">Go to home</Link>}>The link may be old or mistyped.</Message>;
}
