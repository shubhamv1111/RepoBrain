"use client";

import { Background, Controls, Handle, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { memo, useMemo, useState } from "react";
import { Button } from "@/components/ui";
import type { DependencyGraph as Graph, GraphNode } from "@/lib/types";
import { cn, codeHref } from "@/lib/utils";

type FileNode = Node<{ file: GraphNode; selected: boolean }, "file">;

const COLUMN = 8; // files per column around a selected file

const FileBox = memo(function FileBox({ data: { file, selected } }: NodeProps<FileNode>) {
  return (
    <div title={file.id} className={cn("w-52 rounded-md border bg-raised px-3 py-1.5 hover:border-dim", selected ? "border-brand" : "border-line-strong")}>
      <Handle type="target" position={Position.Left} className="invisible" />
      <p className="truncate text-[15px] font-medium text-fg">{file.label}</p>
      <p className="truncate text-xs text-dim [direction:rtl] text-left">&lrm;{file.folder || "root"}</p>
      <Handle type="source" position={Position.Right} className="invisible" />
    </div>
  );
});
const nodeTypes = { file: FileBox };

const toNode = (file: GraphNode, position: { x: number; y: number }, selected = false): FileNode => ({ id: file.id, type: "file", position, data: { file, selected } });
const toEdge = ({ source, target }: Graph["edges"][number], color: string): Edge => ({ id: `${source}>${target}`, source, target, style: { stroke: color } });

/** The most connected files. */
function mapView(graph: Graph) {
  const nodes = graph.nodes.flatMap((f) => (f.position ? [toNode(f, f.position)] : []));
  const shown = new Set(nodes.map((n) => n.id));
  return { nodes, edges: graph.edges.filter((e) => shown.has(e.source) && shown.has(e.target)).map((e) => toEdge(e, "#565a64")) };
}

/** One file in the middle, what uses it on the left, what it uses on the right. */
function focusView(graph: Graph, file: GraphNode) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const edges = graph.edges.filter((e) => e.source === file.id || e.target === file.id);
  const users = edges.filter((e) => e.target === file.id).map((e) => byId.get(e.source)!);
  const used = edges.filter((e) => e.source === file.id && !users.some((u) => u.id === e.target)).map((e) => byId.get(e.target)!);
  const side = (files: GraphNode[], direction: 1 | -1) =>
    files.map((f, i) => {
      const column = Math.floor(i / COLUMN);
      const rows = Math.min(COLUMN, files.length - column * COLUMN);
      return toNode(f, { x: direction * (320 + column * 230), y: ((i % COLUMN) - (rows - 1) / 2) * 68 });
    });
  return { nodes: [...side(users, -1), toNode(file, { x: 0, y: 0 }, true), ...side(used, 1)], edges: edges.map((e) => toEdge(e, "#f47b2a")) };
}

export default function DependencyGraph({ repoId, graph }: { repoId: string; graph: Graph }) {
  const [selected, setSelected] = useState<GraphNode | null>(null);
  const view = useMemo(() => (selected ? focusView(graph, selected) : mapView(graph)), [graph, selected]);

  return (
    <div>
      {selected && (
        <div className="flex animate-appear flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-5 py-2.5 text-sm">
          <Button variant="ghost" className="-ml-2 h-8 px-2" onClick={() => setSelected(null)}><ArrowLeft className="size-4" /> All files</Button>
          <span className="min-w-0 font-mono text-[13px] break-all">{selected.id}</span>
          <span className="text-soft">Used by {selected.usedBy}, uses {selected.uses}</span>
          <Link href={codeHref(repoId, { path: selected.id })} className="ml-auto font-medium text-brand hover:underline">Open file</Link>
        </div>
      )}
      <div className="h-[520px]">
        <ReactFlow
          key={selected?.id ?? "map"} // a new view starts fitted to its own files
          defaultNodes={view.nodes} defaultEdges={view.edges} nodeTypes={nodeTypes} colorMode="dark"
          fitView fitViewOptions={{ padding: 0.06, maxZoom: 1 }} minZoom={0.1}
          nodesDraggable={false} nodesConnectable={false} zoomOnScroll={false} preventScrolling={false}
          onNodeClick={(_, node) => setSelected((node as FileNode).data.file)}
          proOptions={{ hideAttribution: true }} style={{ background: "var(--color-panel)" }}
        >
          <Background color="#27292e" gap={24} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </div>
  );
}
