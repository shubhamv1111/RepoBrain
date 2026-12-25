"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { useId, useState } from "react";
import { Button, inputClass, Notice } from "@/components/ui";
import { api } from "@/lib/api";
import { getGuestLLM, setGuestLLM } from "@/lib/guest-llm";
import type { ProviderSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Enter, test and save a key for one provider, and choose which of its models to use. */
export default function ProviderForm({ provider, signedIn, active }: { provider: ProviderSettings; signedIn: boolean; active: boolean }) {
  const queryClient = useQueryClient();
  const fieldId = useId();
  const guest = signedIn ? undefined : getGuestLLM();
  const guestKey = guest?.provider === provider.id ? guest.apiKey : undefined;
  const hint = provider.savedKeyHint ?? (guestKey ? `••••${guestKey.slice(-4)}` : null);

  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState((guestKey ? guest?.model : provider.model) ?? "");
  const typed = apiKey.trim() || undefined;

  const test = useMutation({ mutationFn: () => api.testKey(provider.id, typed ?? guestKey) });
  const save = useMutation({
    mutationFn: async () => {
      if (signedIn) await api.saveKey(provider.id, { apiKey: typed, model: model.trim() || undefined });
      else setGuestLLM({ provider: provider.id, apiKey: typed ?? guestKey, model: model.trim() || undefined });
    },
    onSuccess: () => {
      setApiKey("");
      return queryClient.invalidateQueries({ queryKey: ["llm-settings"] });
    },
  });
  const remove = useMutation({
    mutationFn: async () => (signedIn ? api.deleteKey(provider.id) : setGuestLLM(undefined)),
    onSuccess: () => {
      setModel("");
      test.reset();
      save.reset();
      return queryClient.invalidateQueries({ queryKey: ["llm-settings"] });
    },
  });

  const models = test.data ?? provider.suggestions;
  const chosen = model.trim() || provider.defaultModel;
  const error = save.error ?? remove.error ?? test.error;
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); test.reset(); remove.reset(); save.mutate(); }}>
      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <label htmlFor={`${fieldId}-key`} className="text-sm font-medium">API key</label>
          <a href={provider.keyUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-xs text-soft hover:text-fg">Get a {provider.label} key <ExternalLink className="size-3" /></a>
        </div>
        <div className="flex gap-2">
          <input
            id={`${fieldId}-key`}
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={apiKey}
            onChange={(e) => { setApiKey(e.target.value); test.reset(); save.reset(); }}
            placeholder={hint ? `Saved key ${hint}. Type to replace it.` : provider.keyPlaceholder}
            className={cn(inputClass, "font-mono placeholder:font-sans")}
          />
          <Button className="h-10" busy={test.isPending} disabled={!typed && !hint} onClick={() => { save.reset(); test.mutate(); }}>Test key</Button>
        </div>
      </div>

      <div>
        <label htmlFor={`${fieldId}-model`} className="mb-2 block text-sm font-medium">Model</label>
        <input
          id={`${fieldId}-model`}
          list={`${fieldId}-models`}
          autoComplete="off"
          spellCheck={false}
          value={model}
          onChange={(e) => { setModel(e.target.value); save.reset(); }}
          placeholder={`${provider.defaultModel} (default)`}
          className={cn(inputClass, "font-mono")}
        />
        <datalist id={`${fieldId}-models`}>{models.map((m) => <option key={m} value={m} />)}</datalist>
        <p className="mt-2 text-xs leading-5 text-dim">
          {test.data ? `Your key can use ${test.data.length} models. ` : "Test your key to list every model it can use. "}You can type any model name.
        </p>
      </div>

      {error && <Notice>{error.message}</Notice>}
      {!error && save.isSuccess && <Notice tone="ok">Saved. {provider.label} ({chosen}) now answers your questions.</Notice>}
      {!error && !save.isSuccess && test.data && (
        test.data.includes(chosen) || !test.data.length
          ? <Notice tone="ok">The key works. Save to start using it.</Notice>
          : <Notice tone="warn">The key works, but “{chosen}” is not in its model list. Pick another model.</Notice>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-5">
        <Button type="submit" variant="primary" busy={save.isPending} disabled={!typed && !hint}>{!signedIn ? "Use in this tab" : active || typed ? "Save" : "Save and use"}</Button>
        {hint && <Button variant="danger" busy={remove.isPending} onClick={() => remove.mutate()}>Remove key</Button>}
        <p className="basis-full pt-1 text-xs leading-5 text-dim">
          {signedIn ? "Your key is encrypted before it is stored, and is never shown again." : "Without signing in, the key stays in this tab and is forgotten when you close it."}
        </p>
      </div>
    </form>
  );
}
