"use client";

import { Maximize2 } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { CopyButton } from "@/components/CodeView";
import { Dialog, IconButton, Skeleton } from "@/components/ui";

const THEME = {
  background: "#131518", primaryColor: "#1c1e22", primaryBorderColor: "#4a4e57", primaryTextColor: "#ededef",
  lineColor: "#7f838c", secondaryColor: "#1c1e22", tertiaryColor: "#131518", edgeLabelBackground: "#131518", fontSize: "14px",
};

export default function Diagram({ code }: { code: string }) {
  const id = `diagram${useId().replace(/\W/g, "")}`;
  const [result, setResult] = useState<{ code: string; svg: string | null }>();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const { default: mermaid } = await import("mermaid");
      // "strict" sanitises labels, which come from an AI answer.
      mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "base", themeVariables: THEME, fontFamily: "inherit", suppressErrorRendering: true, flowchart: { useMaxWidth: false } });
      const svg = await mermaid.render(id, code).then((r) => r.svg, () => null);
      if (live) setResult({ code, svg });
    })();
    return () => { live = false; };
  }, [code, id]);

  if (result?.code !== code) return <Skeleton className="h-72 rounded-lg" />;
  if (!result.svg) {
    return (
      <div>
        <p className="mb-3 text-sm text-soft">This diagram could not be drawn. Here is its source:</p>
        <pre className="overflow-x-auto rounded-md bg-page p-4 font-mono text-xs leading-5">{code}</pre>
      </div>
    );
  }
  // Ids inside the SVG must stay unique when it is shown a second time.
  const large = result.svg.replaceAll(id, `${id}large`);
  return (
    <div className="relative">
      <div className="absolute -top-1 -right-1 z-10 flex rounded-md bg-panel/80">
        <CopyButton text={code} label="Copy Mermaid source" />
        <IconButton label="Expand diagram" onClick={() => setExpanded(true)}><Maximize2 className="size-4" /></IconButton>
      </div>
      <div className="flex overflow-x-auto [&_svg]:mx-auto [&_svg]:shrink-0" role="img" aria-label="Architecture diagram" dangerouslySetInnerHTML={{ __html: result.svg }} />
      <Dialog open={expanded} onClose={() => setExpanded(false)} title="How the parts fit together" wide>
        <div className="flex max-h-[75vh] justify-center overflow-auto [&_svg]:h-[72vh] [&_svg]:w-full [&_svg]:max-w-none!" dangerouslySetInnerHTML={{ __html: large }} />
      </Dialog>
    </div>
  );
}
