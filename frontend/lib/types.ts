export type RepoStatus = "queued" | "cloning" | "analysing" | "saving" | "ready" | "failed";

export interface RepoCard {
  id: string;
  owner: string;
  name: string;
  description: string;
  isPublic: boolean;
  status: RepoStatus;
  files: number;
  language: string | null;
  needsReindex: boolean;
  indexedAt: string | null;
}

/** One of the user's own repositories on GitHub. */
export interface GitHubRepo {
  owner: string;
  name: string;
  description: string;
  private: boolean;
  language: string | null;
  pushedAt: string | null;
  empty: boolean;
}

export interface GitHubRepos {
  connected: boolean;
  privateAccess: boolean;
  /** There are more than the list shows. */
  more: boolean;
  repos: GitHubRepo[];
}

export interface FileEntry {
  path: string;
  lines: number;
}

export interface RepoOverview {
  id: string;
  repoUrl: string;
  owner: string;
  name: string;
  description: string;
  stars: number;
  isPublic: boolean;
  status: RepoStatus;
  error: string | null;
  needsReindex: boolean;
  indexedAt: string | null;
  metrics: { files: number; lines: number; symbols: number; commits: number } | null;
  languages: { name: string; percent: number }[];
  summary: string | null;
  aiStatus: "pending" | "ready" | "failed" | null;
  aiError: string | null;
  mermaidDiagram: string | null;
  diagramSource: "ai" | "imports" | null;
  /** Where to start reading, in order. */
  readingPath: { path: string; why: string }[];
  files: FileEntry[];
}

export interface FileContent extends FileEntry {
  content: string;
  language: string;
}

/** A place in the code, as cited by an answer or an issue. */
export interface CodeRef {
  path: string;
  start?: number;
  end?: number;
}

export interface Source {
  filePath: string;
  lineStart: number;
  lineEnd: number;
  name: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  feedback?: "up" | "down" | null;
  error?: boolean;
}

export interface SessionItem {
  id: string;
  title: string;
  updatedAt: string;
}

export type ChatEvent =
  | { type: "sources"; sources: Source[] }
  | { type: "token"; text: string }
  | { type: "done"; answer: string; messageId: string; sessionId: string }
  | { type: "error"; message: string };

export type Severity = "HIGH" | "MEDIUM" | "LOW";

export interface Issue {
  rule: string;
  severity: Severity;
  title: string;
  advice: string;
  filePath: string;
  line: number;
  detail: string;
}

export interface GraphNode {
  id: string;
  lines: number;
  uses: number;
  usedBy: number;
  /** Tests, examples and docs, which matter less when reading the code. */
  support: boolean;
}

export interface DependencyGraph {
  totalConnected: number;
  nodes: GraphNode[];
  edges: { source: string; target: string }[];
}

export interface FileValue {
  filePath: string;
  value: number;
}

export interface Commit {
  hash: string;
  author: string;
  date: string;
  message: string;
  files: number;
}

export interface Insights {
  dependencyGraph: DependencyGraph;
  issues: { counts: Record<Severity, number>; items: Issue[] };
  hotspots: { largestFiles: FileValue[]; mostChanged: FileValue[]; commitsAnalysed: number };
  commits: Commit[];
}

export type CustomProviderId = "openai" | "anthropic" | "gemini";
export type ProviderId = "default" | CustomProviderId;

export interface LLMChoice {
  provider: ProviderId;
  model?: string;
  apiKey?: string;
}

export interface ProviderSettings {
  id: CustomProviderId;
  label: string;
  note: string;
  keyUrl: string;
  keyPlaceholder: string;
  defaultModel: string;
  suggestions: string[];
  savedKeyHint: string | null;
  model: string | null;
}

export interface LLMSettings {
  signedIn: boolean;
  active: ProviderId;
  default: { available: boolean; models: string[]; model: string; dailyLimit: number };
  providers: ProviderSettings[];
}

export interface Me {
  user: { name: string; email: string | null; image: string | null; github: boolean } | null;
  token: string | null;
  expiresAt: number;
  /** Where the user can review or end the access they gave on GitHub. */
  githubAccessUrl?: string;
}
