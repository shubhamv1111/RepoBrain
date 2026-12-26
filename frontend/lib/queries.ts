import { useQuery } from "@tanstack/react-query";
import { api, getMe } from "./api";
import { useGuestLLM } from "./guest-llm";

export const useMe = () => useQuery({ queryKey: ["me"], queryFn: getMe, staleTime: Infinity });

export const useRepos = () => useQuery({ queryKey: ["repos"], queryFn: api.repos });

/** The user's own repositories on GitHub, once they have connected it. */
export function useGitHubRepos() {
  const me = useMe().data;
  return useQuery({ queryKey: ["github-repos"], queryFn: api.githubRepos, enabled: !!me?.user?.github, staleTime: 5 * 60_000 });
}

export const useRepo = (repoId: string, enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["repo", repoId],
    queryFn: () => api.overview(repoId),
    // The summary is written after the repository opens.
    refetchInterval: (query) => (query.state.data?.aiStatus === "pending" ? 2000 : false),
  });

export const useInsights = (repoId: string) =>
  useQuery({ queryKey: ["insights", repoId], queryFn: () => api.insights(repoId) });

export const useFile = (repoId: string, path: string) =>
  useQuery({ queryKey: ["file", repoId, path], queryFn: () => api.file(repoId, path), staleTime: Infinity });

export const useSessions = (repoId: string) =>
  useQuery({ queryKey: ["sessions", repoId], queryFn: () => api.sessions(repoId) });

export const useLLMSettings = () => useQuery({ queryKey: ["llm-settings"], queryFn: api.llmSettings });

/** Name of the AI that will answer the next question. */
export function useActiveModel(): string | null {
  const { data } = useLLMSettings();
  const guest = useGuestLLM();
  if (!data) return null;
  const choice = data.signedIn ? undefined : guest;
  const active = choice?.provider ?? data.active;
  if (active === "default") return choice?.model ?? data.default.model;
  const provider = data.providers.find((p) => p.id === active)!;
  return choice?.model || provider.model || provider.defaultModel;
}
