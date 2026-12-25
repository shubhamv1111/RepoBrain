import { Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

/** Loading versions of each page. They copy the real layout, so nothing jumps when the data arrives. */

function Loading({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return <div role="status" aria-label={`Loading ${label}`} className={className}>{children}</div>;
}

const Bar = ({ w, className }: { w: string; className?: string }) => <Skeleton className={cn("h-4", className)} style={{ width: w }} />;

function CardHead({ w = "9rem" }: { w?: string }) {
  return <div className="flex h-13 items-center border-b border-line px-5"><Bar w={w} /></div>;
}

export function HomeSkeleton() {
  return (
    <Loading label="your repositories" className="mx-auto max-w-5xl px-5 py-10 md:py-14">
      <Bar w="15rem" className="h-8" /><Bar w="21rem" className="mt-3 max-w-full" />
      <Skeleton className="mt-7 h-14 rounded-xl" />
      <div className="mt-10 grid gap-4 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="card p-5"><div className="flex gap-3.5"><Skeleton className="size-10 rounded-lg" /><div className="flex-1 space-y-2.5"><Bar w="55%" /><Bar w="85%" className="h-3" /></div></div><Bar w="65%" className="mt-6 h-3" /></div>)}</div>
    </Loading>
  );
}

export function OverviewSkeleton() {
  return (
    <Loading label="the overview" className="mx-auto max-w-5xl space-y-8 px-4 py-8 md:px-6 md:py-10">
      <div><div className="flex items-center gap-4"><Skeleton className="size-12 rounded-xl" /><div className="space-y-2.5"><Bar w="13rem" className="h-6" /><Bar w="9rem" className="h-3" /></div></div><div className="mt-6 max-w-3xl space-y-3.5"><Bar w="100%" /><Bar w="94%" /><Bar w="60%" /></div></div>
      <Skeleton className="h-20 rounded-xl" />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="card"><CardHead />{[70, 55, 62, 48].map((w) => <div key={w} className="flex gap-4 px-5 py-4"><Skeleton className="size-7 rounded-full" /><div className="flex-1 space-y-2.5"><Bar w="38%" /><Bar w={`${w}%`} className="h-3" /></div></div>)}</div>
        <div className="card"><CardHead /><div className="space-y-4 p-5"><Skeleton className="h-11 rounded-lg" /><Bar w="70%" /><Bar w="85%" /><Bar w="60%" /></div></div>
      </div>
    </Loading>
  );
}

export function CodeLinesSkeleton() {
  return <div className="space-y-3 p-5">{[42, 58, 50, 0, 66, 78, 35, 61, 0, 47, 72, 55, 30, 64].map((w, i) => (w ? <Bar key={i} w={`${w}%`} className="h-3" /> : <div key={i} className="h-3" />))}</div>;
}

export function CodeSkeleton() {
  return (
    <Loading label="the files" className="flex h-full">
      <div className="hidden w-68 shrink-0 space-y-3.5 border-r border-line p-4 md:block"><Bar w="45%" className="h-3" />{[60, 72, 54, 66].map((w) => <Bar key={w} w={`${w}%`} className="h-3.5" />)}<Skeleton className="mt-6 h-9 rounded-lg" />{[50, 64, 42, 70, 58, 46, 62].map((w) => <Bar key={w} w={`${w}%`} className="h-3.5" />)}</div>
      <div className="min-w-0 flex-1"><div className="flex h-12 items-center border-b border-line px-5"><Bar w="12rem" /></div><div className="flex h-12 items-center border-b border-line px-5"><Bar w="18rem" className="h-3" /></div><CodeLinesSkeleton /></div>
    </Loading>
  );
}

export function ConversationSkeleton() {
  return <Loading label="the conversation" className="space-y-8"><Skeleton className="ml-auto h-12 w-3/5 rounded-2xl" /><div className="flex gap-4"><Skeleton className="size-8 rounded-lg" /><div className="flex-1 space-y-3.5 pt-1.5"><Bar w="96%" /><Bar w="88%" /><Bar w="55%" /><Skeleton className="h-28 rounded-lg" /></div></div></Loading>;
}

export const SessionsSkeleton = () => <Loading label="conversations" className="space-y-4 px-2.5 pt-2">{[80, 65, 74].map((w) => <div key={w} className="space-y-2"><Bar w={`${w}%`} className="h-3.5" /><Bar w="35%" className="h-2.5" /></div>)}</Loading>;

export function ChatSkeleton() {
  return (
    <Loading label="the chat" className="flex h-full">
      <div className="hidden w-64 shrink-0 border-r border-line p-3 lg:block"><Skeleton className="mb-3 h-9 rounded-lg" /><SessionsSkeleton /></div>
      <div className="mx-auto flex w-full max-w-3xl flex-col px-4 pb-5 md:px-6"><div className="flex-1 pt-14"><Bar w="70%" className="h-8" /><Bar w="50%" className="mt-4" /><div className="mt-8 grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-18 rounded-xl" />)}</div></div><Skeleton className="h-26 rounded-2xl" /></div>
    </Loading>
  );
}

const ListCard = ({ rows, bar }: { rows: number; bar?: boolean }) => (
  <div className="card"><CardHead />{Array.from({ length: rows }, (_, i) => <div key={i} className="space-y-2.5 px-5 py-3.5"><Bar w={`${72 - (i % 4) * 11}%`} className="h-3.5" />{bar ? <Skeleton className="h-1.5 rounded-full" /> : <Bar w="30%" className="h-2.5" />}</div>)}</div>
);

export function InsightsContentSkeleton({ view }: { view: string }) {
  if (view === "connections") {
    return (
      <Loading label="connections" className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="card"><CardHead w="4rem" /><div className="space-y-4 p-4"><Skeleton className="h-9 rounded-lg" />{[80, 62, 74, 55, 68, 60].map((w) => <Bar key={w} w={`${w}%`} className="h-3.5" />)}</div></div>
        <div className="card"><CardHead /><div className="flex items-center gap-12 p-6">{[3, 1, 4].map((n, i) => <div key={i} className={cn("flex-1 space-y-2", i !== 1 && "hidden lg:block")}>{n === 1 ? <Skeleton className="h-32 rounded-xl" /> : Array.from({ length: n }, (_, j) => <Skeleton key={j} className="h-9 rounded-lg" />)}</div>)}</div></div>
      </Loading>
    );
  }
  return <Loading label={view} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]"><ListCard rows={6} /><ListCard rows={7} bar /></Loading>;
}

export function InsightsSkeleton() {
  return <div className="mx-auto max-w-6xl px-4 py-8 md:px-6"><Skeleton className="h-11 w-80 max-w-full rounded-xl" /><Bar w="28rem" className="mt-5 mb-7 max-w-full" /><InsightsContentSkeleton view="connections" /></div>;
}

export function SettingsSkeleton() {
  return (
    <Loading label="settings" className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="card space-y-3 p-4"><Skeleton className="size-9 rounded-lg" /><Bar w="70%" /><Bar w="50%" className="h-3" /></div>)}</div>
      <div className="card space-y-5 p-6"><Bar w="25%" /><Skeleton className="h-11 rounded-lg" /><Bar w="20%" /><Skeleton className="h-11 rounded-lg" /><Skeleton className="h-10 w-28 rounded-lg" /></div>
    </Loading>
  );
}
