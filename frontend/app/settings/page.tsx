"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import ProviderForm from "@/components/settings/ProviderForm";
import { SignInButton } from "@/components/shell/Account";
import { Button, inputClass, Message, Notice, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { setGuestLLM, useGuestLLM } from "@/lib/guest-llm";
import { useLLMSettings } from "@/lib/queries";
import type { LLMSettings, ProviderId } from "@/lib/types";
import { cn } from "@/lib/utils";

function BuiltIn({ settings, model, active }: { settings: LLMSettings; model: string; active: boolean }) {
  const queryClient = useQueryClient();
  const [choice, setChoice] = useState(model);
  const save = useMutation({
    mutationFn: async () => {
      if (settings.signedIn) await api.setActive("default", choice);
      else setGuestLLM({ provider: "default", model: choice });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["llm-settings"] }),
  });

  if (!settings.default.available) return <Notice tone="warn">The built-in AI is not set up on this server. Use your own API key instead.</Notice>;
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <p className="text-sm leading-6 text-soft">Works without a key. It is shared by everyone, so each visitor gets {settings.default.dailyLimit} answers a day. If a model is busy, another one steps in.</p>
      <div>
        <label htmlFor="default-model" className="mb-2 block text-sm font-medium">Model</label>
        <select id="default-model" value={choice} onChange={(e) => { setChoice(e.target.value); save.reset(); }} className={cn(inputClass, "font-mono")}>
          {settings.default.models.map((m) => <option key={m}>{m}</option>)}
        </select>
      </div>
      {save.isError && <Notice>{save.error.message}</Notice>}
      {save.isSuccess && <Notice tone="ok">Saved. The built-in AI answers your questions.</Notice>}
      <div className="border-t border-line pt-5"><Button type="submit" variant="primary" busy={save.isPending} disabled={active && choice === model}>{active ? "Save" : "Use built-in AI"}</Button></div>
    </form>
  );
}

function ModelSettings({ settings }: { settings: LLMSettings }) {
  const guest = useGuestLLM();
  const choice = settings.signedIn ? undefined : guest;
  const active: ProviderId = choice?.provider ?? settings.active;
  const [tab, setTab] = useState<ProviderId>(active);
  const provider = settings.providers.find((p) => p.id === tab);
  const options = [{ id: "default" as const, label: "Built-in AI", note: "Free, no key needed" }, ...settings.providers];

  return (
    <div className="grid overflow-hidden rounded-lg border border-line bg-panel md:grid-cols-[230px_minmax(0,1fr)]">
      <div role="tablist" aria-label="AI provider" aria-orientation="vertical" className="border-b border-line p-2 md:border-r md:border-b-0">
        {options.map((o) => (
          <button key={o.id} role="tab" id={`tab-${o.id}`} aria-selected={tab === o.id} aria-controls="provider-panel" onClick={() => setTab(o.id)} className={cn("flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left", tab === o.id ? "bg-raised" : "hover:bg-raised/50")}>
            <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{o.label}</span><span className="block text-xs text-dim">{o.note}</span></span>
            {active === o.id && <span className="rounded bg-ok/12 px-1.5 py-0.5 text-[11px] font-medium text-ok">In use</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="provider-panel" aria-labelledby={`tab-${tab}`} className="p-5 md:p-6">
        {provider
          ? <ProviderForm key={provider.id} provider={provider} signedIn={settings.signedIn} active={active === provider.id} />
          : <BuiltIn settings={settings} active={active === "default"} model={choice?.provider === "default" && choice.model ? choice.model : settings.default.model} />}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { data, error, refetch } = useLLMSettings();
  if (error) return <Message title="Settings could not be loaded" action={<Button onClick={() => refetch()}>Try again</Button>}>{error.message}</Message>;
  return (
    <div className="mx-auto max-w-4xl px-5 py-10 md:py-14">
      <h1 className="text-2xl font-semibold tracking-tight">AI model</h1>
      <p className="mt-2 mb-7 max-w-2xl leading-7 text-soft">Choose who writes summaries and answers your questions: the built-in AI, or your own OpenAI, Claude or Gemini account.</p>
      {!data ? <Skeleton className="h-96" /> : (
        <>
          {!data.signedIn && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-panel px-5 py-3.5">
              <p className="text-sm text-soft">Sign in to save your key and use it on every device.</p><SignInButton />
            </div>
          )}
          <ModelSettings key={String(data.signedIn)} settings={data} />
        </>
      )}
    </div>
  );
}
