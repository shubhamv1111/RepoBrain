import { setServerDown } from "./connection";
import { getGuestLLM } from "./guest-llm";
import type {
  ChatEvent, CustomProviderId, FileContent, Insights, LLMChoice, LLMSettings, Me, Message, ProviderId,
  GitHubRepos, RepoCard, RepoOverview, RepoStatus, SessionItem,
} from "./types";

const BASE = `${(process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "")}/api`;

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

// ── Identity ────────────────────────────────────────────────

let mePromise: Promise<Me> | null = null;

/** The signed-in user and backend token, refreshed shortly before the token expires. */
export async function getMe(): Promise<Me> {
  if (mePromise) {
    const me = await mePromise;
    if (!me.user || me.expiresAt - Date.now() > 60_000) return me;
  }
  mePromise = fetch("/api/token", { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<Me>) : Promise.reject(new Error())))
    .then(async (me) => {
      if (me.token) await claimGuestWork(me.token);
      return me;
    })
    .catch(() => {
      mePromise = null; // try again on the next call
      return { user: null, token: null, expiresAt: 0 };
    });
  return mePromise;
}

const GUEST = "repobrain.guest";

/** Move what this browser added before signing in to the account. Failing is fine: it runs again later. */
async function claimGuestWork(token: string) {
  const guest = localStorage.getItem(GUEST);
  if (!guest) return;
  const claimed = await fetch(`${BASE}/library/claim`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "X-Guest-Id": guest } }).catch(() => null);
  if (claimed?.ok) localStorage.removeItem(GUEST);
}

function guestId(): string {
  let id = localStorage.getItem(GUEST);
  if (!id) {
    // randomUUID only exists on https and localhost
    const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    id = hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
    localStorage.setItem(GUEST, id);
  }
  return id;
}

/** Signed-in users have their choice saved on the server; guests send it along. */
async function currentLLM(): Promise<LLMChoice | undefined> {
  return (await getMe()).token ? undefined : getGuestLLM();
}

// ── Requests ────────────────────────────────────────────────

interface Options {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
}

async function send(path: string, { method = "GET", body, signal }: Options = {}): Promise<Response> {
  const { token } = await getMe();
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : { "X-Guest-Id": guestId() };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method, headers, signal, body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    setServerDown(true);
    throw new ApiError("The server did not answer. Please try again in a moment.", 0);
  }
  setServerDown(false);
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const detail = typeof data?.detail === "string" ? data.detail : "The request could not be completed.";
    throw new ApiError(detail, response.status);
  }
  return response;
}

async function request<T>(path: string, options?: Options): Promise<T> {
  const response = await send(path, options);
  return response.status === 204 ? (undefined as T) : response.json();
}

/** Read server-sent events from a normal request, so auth headers and POST work. */
async function* stream<T>(path: string, options?: Options): AsyncGenerator<T> {
  const response = await send(path, options);
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += value;
    const events = buffer.split("\n\n");
    buffer = events.pop()!;
    for (const event of events) if (event.startsWith("data: ")) yield JSON.parse(event.slice(6)) as T;
  }
}

const id = encodeURIComponent;

export const api = {
  repos: () => request<{ repos: RepoCard[] }>("/repos").then((r) => r.repos),
  githubRepos: () => request<GitHubRepos>("/github/repos"),
  addRepo: async (repoUrl: string, githubToken?: string) =>
    request<{ repoId: string; alreadyIndexed: boolean }>("/repos", {
      method: "POST", body: { repoUrl, githubToken: githubToken || undefined, llm: await currentLLM() },
    }),
  removeRepo: (repoId: string) => request<void>(`/repos/${id(repoId)}`, { method: "DELETE" }),
  reindex: async (repoId: string, githubToken?: string) =>
    request(`/repos/${id(repoId)}/reindex`, {
      method: "POST", body: { githubToken: githubToken || undefined, llm: await currentLLM() },
    }),
  progress: (repoId: string, signal: AbortSignal) =>
    stream<{ status: RepoStatus; error: string | null }>(`/repos/${id(repoId)}/progress`, { signal }),

  overview: (repoId: string) => request<RepoOverview>(`/repos/${id(repoId)}/overview`),
  file: (repoId: string, path: string) => request<FileContent>(`/repos/${id(repoId)}/file?path=${id(path)}`),
  insights: (repoId: string) => request<Insights>(`/repos/${id(repoId)}/insights`),
  rewriteSummary: async (repoId: string) =>
    request(`/repos/${id(repoId)}/summary`, { method: "POST", body: { llm: await currentLLM() } }),

  ask: async function* (repoId: string, query: string, sessionId: string | null, signal: AbortSignal) {
    const body = { query, sessionId, llm: await currentLLM() };
    yield* stream<ChatEvent>(`/repos/${id(repoId)}/query`, { method: "POST", body, signal });
  },
  sessions: (repoId: string) =>
    request<{ sessions: SessionItem[] }>(`/repos/${id(repoId)}/sessions`).then((r) => r.sessions),
  session: (sessionId: string) => request<{ messages: Message[] }>(`/sessions/${id(sessionId)}`),
  deleteSession: (sessionId: string) => request<void>(`/sessions/${id(sessionId)}`, { method: "DELETE" }),
  feedback: (messageId: string, sessionId: string, liked: boolean) =>
    request<void>("/feedback", { method: "POST", body: { messageId, sessionId, liked } }),

  llmSettings: () => request<LLMSettings>("/settings/llm"),
  testKey: (provider: CustomProviderId, apiKey?: string) =>
    request<{ models: string[] }>("/settings/llm/test", { method: "POST", body: { provider, apiKey } }).then((r) => r.models),
  saveKey: (provider: CustomProviderId, body: { apiKey?: string; model?: string }) =>
    request<void>(`/settings/llm/keys/${provider}`, { method: "PUT", body }),
  deleteKey: (provider: CustomProviderId) => request<void>(`/settings/llm/keys/${provider}`, { method: "DELETE" }),
  setActive: (provider: ProviderId, model?: string) =>
    request<void>("/settings/llm/active", { method: "PUT", body: { provider, model } }),
};
