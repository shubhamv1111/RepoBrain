import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "How it works" };

const SECTIONS = [
  { title: "Adding a repository", items: [
    ["Public repositories", "Paste a GitHub link. RepoBrain downloads the code, reads every source file and opens the repository in a few seconds. The written summary follows shortly after."],
    ["Your own repositories", "Sign in with GitHub, or connect it to your account, and pick one from the list on the home page. Links to other people's repositories work the same way as before."],
    ["Private repositories", "Allow private access when you connect GitHub. Your access is encrypted, kept only while you are signed in, and used only to list and download. The copy RepoBrain makes opens only for your account. If you prefer, add a single repository with an access token instead."],
    ["Private code and AI", "The summary and answers are written by the AI chosen in Settings, which receives the parts of the code it needs. Use your own key if private code should only go to a provider you trust."],
    ["Keeping it current", "RepoBrain works on a copy of the code. Use Update at the top of a repository to fetch the latest version."],
  ]},
  { title: "Asking questions", items: [
    ["How answers are made", "Your question is matched against the code in two ways: by words, including file and function names, and by meaning. The best matches go to the AI model together with the question."],
    ["Checking an answer", "File names inside an answer are links. Select one to see the exact lines next to the conversation. AI can be wrong, so check what matters."],
    ["Follow-ups and history", "You can ask about commits and refer to earlier questions. Conversations are visible only to you. What you add before signing in moves to your account when you do."],
  ]},
  { title: "Reading insights", items: [
    ["Connections", "Choose a file to see what uses it, on the left, and what it uses, on the right. Works for Python, JavaScript and TypeScript."],
    ["Possible issues", "Pattern checks for things like hardcoded secrets, unsafe code and very long functions. They point to places worth a look and are not a security audit."],
    ["Activity", "Shows recent commits and the files they change most. Those files are often where bugs collect."],
  ]},
  { title: "Using your own AI account", items: [
    ["Why", "The built-in AI is shared and has a daily limit. With your own OpenAI, Claude or Gemini key you use your own quota and choose any model. Gemini has a free tier."],
    ["Where the key goes", "If you are signed in, the key is encrypted and stored with your account. If not, it stays in the browser tab and is forgotten when you close it. It is sent only to the provider you chose."],
  ]},
] as const;

export default function DocsPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10 md:py-14">
      <h1 className="text-[28px] font-semibold tracking-tight">How it works</h1>
      <p className="mt-2 leading-7 text-soft">What RepoBrain does with a repository, and how to get good answers from it.</p>
      {SECTIONS.map((section) => (
        <section key={section.title} className="mt-11">
          <h2 className="mb-1 text-lg font-semibold">{section.title}</h2>
          <dl className="divide-y divide-line">
            {section.items.map(([term, text]) => (
              <div key={term} className="grid gap-1 py-4 sm:grid-cols-[200px_1fr] sm:gap-6"><dt className="text-sm leading-6 font-medium">{term}</dt><dd className="text-sm leading-6 text-soft">{text}</dd></div>
            ))}
          </dl>
        </section>
      ))}
      <p className="mt-11 text-sm text-soft">Ready? <Link href="/" className="font-medium text-brand hover:underline">Add a repository</Link> or <Link href="/settings" className="font-medium text-brand hover:underline">choose your AI model</Link>.</p>
    </div>
  );
}
