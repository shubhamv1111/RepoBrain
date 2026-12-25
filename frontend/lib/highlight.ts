import hljs from "highlight.js/lib/common";

// Loaded with a dynamic import, so pages without code do not download it.
const ALIASES: Record<string, string> = { vue: "xml", svelte: "xml", html: "xml", toml: "ini", tsx: "typescript", jsx: "javascript", sh: "bash" };

/** Highlighted HTML. highlight.js escapes the code itself, so this is safe to insert. */
export function highlight(code: string, language: string): string | null {
  const name = ALIASES[language] ?? language;
  if (!hljs.getLanguage(name) || code.length > 200_000) return null;
  return hljs.highlight(code, { language: name, ignoreIllegals: true }).value;
}
