"use client";

import { useParams } from "next/navigation";
import RepoGate from "@/components/repo/RepoGate";
import RepoHeader from "@/components/repo/RepoHeader";

export default function RepoLayout({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="flex h-full flex-col">
      <RepoHeader repoId={id} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <RepoGate key={id} repoId={id}>{children}</RepoGate>
      </div>
    </div>
  );
}
