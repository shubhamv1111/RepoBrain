"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Asterisk, CircleDashed, CloudOff, Gem, Zap, type LucideIcon } from "lucide-react";
import { useState } from "react";
import ProviderForm from "@/components/settings/ProviderForm";
import { SignInButton } from "@/components/shell/Account";
import { Button, inputClass, Message, Notice } from "@/components/ui";
import { SettingsSkeleton } from "@/components/ui/skeletons";
import { api } from "@/lib/api";
import { setGuestLLM, useGuestLLM } from "@/lib/guest-llm";
import { useLLMSettings } from "@/lib/queries";
import type { LLMSettings, ProviderId } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS: Record<ProviderId, LucideIcon> = { default: Zap, gemini: Gem, openai: CircleDashed, anthropic: Asterisk };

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
    <div className="space-y-5">
      <div role="tablist" aria-label="AI provider" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {options.map((o) => {
          const Icon = ICONS[o.id];
          return (
            <button key={o.id} role="tab" id={`tab-${o.id}`} aria-selected={tab === o.id} aria-controls="provider-panel" onClick={() => setTab(o.id)} className={cn("card flex flex-col items-start p-4 text-left transition-colors", tab === o.id ? "border-brand/70! bg-raised/60" : "hover:border-line-strong")}>
              <span className="flex w-full items-center justify-between">
                <span className={cn("flex size-9 items-center justify-center rounded-lg", tab === o.id ? "bg-brand/15 text-brand" : "bg-raised text-soft")}><Icon className="size-4.5" /></span>
                {active === o.id && <span className="flex items-center gap-1.5 rounded-full bg-ok/12 px-2 py-0.5 text-[11px] font-medium text-ok"><span className="size-1.5 rounded-full bg-ok" />In use</span>}
              </span>
              <span className="mt-3.5 text-sm font-semibold">{o.label}</span><span className="mt-0.5 text-xs text-dim">{o.note}</span>
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id="provider-panel" aria-labelledby={`tab-${tab}`} key={tab} className="card animate-appear p-5 md:p-7">
        {provider
          ? <ProviderForm key={provider.id} provider={provider} signedIn={settings.signedIn} active={active === provider.id} />
          : <BuiltIn settings={settings} active={active === "default"} model={choice?.provider === "default" && choice.model ? choice.model : settings.default.model} />}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { data, error, refetch } = useLLMSettings();
  if (error) return <Message icon={CloudOff} title="Settings could not be loaded" action={<Button onClick={() => refetch()}>Try again</Button>}>{error.message}</Message>;
  return (
    <div className="mx-auto max-w-4xl px-5 py-10 md:py-14">
      <h1 className="text-[28px] font-semibold tracking-tight">AI model</h1>
      <p className="mt-2 mb-7 max-w-2xl leading-7 text-soft">Choose who writes summaries and answers your questions: the built-in AI, or your own OpenAI, Claude or Gemini account.</p>
      {!data ? <SettingsSkeleton /> : (
        <>
          {!data.signedIn && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 card">
              <p className="text-sm text-soft">Sign in to save your key and use it on every device.</p><SignInButton />
            </div>
          )}
          <ModelSettings key={String(data.signedIn)} settings={data} />
        </>
      )}
    </div>
  );
}
