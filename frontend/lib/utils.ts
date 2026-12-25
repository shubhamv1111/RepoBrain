import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { CodeRef } from "./types";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto", style: "short" });

export function timeAgo(date: string): string {
  const seconds = (new Date(date).getTime() - Date.now()) / 1000;
  const units = [["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60]] as const;
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return relative.format(Math.trunc(seconds / size), unit);
  }
  return "just now";
}

export const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

export const lineLabel = ({ start, end }: CodeRef) => (!start ? "" : end && end !== start ? `${start}-${end}` : `${start}`);

export function codeHref(repoId: string, ref: CodeRef): string {
  const params = new URLSearchParams({ path: ref.path });
  if (ref.start) params.set("lines", lineLabel(ref));
  return `/repo/${repoId}/code?${params}`;
}

export const askHref = (repoId: string, question: string) => `/repo/${repoId}/chat?q=${encodeURIComponent(question)}`;

export const plural = (n: number, word: string) => `${n.toLocaleString("en")} ${n === 1 ? word : `${word}s`}`;

const LANGUAGE_NAMES: Record<string, string> = {
  javascript: "JavaScript", typescript: "TypeScript", cpp: "C++", csharp: "C#", php: "PHP", html: "HTML", css: "CSS",
  scss: "SCSS", sql: "SQL", graphql: "GraphQL", bash: "Shell",
};
export const languageName = (id: string) => LANGUAGE_NAMES[id] ?? id.charAt(0).toUpperCase() + id.slice(1);

export const LANGUAGE_COLORS: Record<string, string> = {
  typescript: "#4a8fd9", javascript: "#e3c94f", python: "#5b9e6f", java: "#c0803a", go: "#3fb8cf", rust: "#d08a62",
  ruby: "#c4524f", php: "#8288c4", c: "#8d949e", cpp: "#dc6a92", csharp: "#5faa48", html: "#dd6a45", css: "#8f6fc4",
  scss: "#c96a9a", bash: "#8dc263", vue: "#4fb488", kotlin: "#a47de0", swift: "#ea7c4d", dart: "#3aa6b0",
};
