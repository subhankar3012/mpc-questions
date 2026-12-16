import { HOME_CONTAINER_CLASS } from "@/components/Layout";
import { cn } from "@/utils/cn";

export function QuestionFeedSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label="Loading question papers"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex flex-col overflow-hidden rounded-[12px] border border-[#D9DEE5] bg-white"
        >
          <div className="flex h-12 items-center justify-between border-b border-[#D9DEE5] px-4">
            <div className="flex items-center gap-2">
              <div className="h-5 w-16 rounded-[4px] bg-[#E5E9EF] animate-pulse" />
              <div className="h-4 w-10 rounded bg-[#F1F3F5] animate-pulse" />
            </div>
            <div className="h-7 w-7 rounded-[8px] bg-[#F1F3F5] animate-pulse" />
          </div>
          <div className="w-full aspect-[4/5] md:aspect-[4/3] bg-[#F7F7F4] p-4">
            <div className="h-full w-full rounded-[8px] bg-[#ECEFEA] animate-pulse" />
          </div>
          <div className="p-4 space-y-2.5">
            <div className="h-4 w-5/6 rounded bg-[#E5E9EF] animate-pulse" />
            <div className="h-4 w-2/3 rounded bg-[#F1F3F5] animate-pulse" />
            <div className="mt-3 flex items-center justify-between border-t border-[#D9DEE5] pt-3">
              <div className="h-3.5 w-20 rounded bg-[#E5E9EF] animate-pulse" />
              <div className="h-3 w-14 rounded bg-[#F1F3F5] animate-pulse" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function PaperViewerSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12" aria-busy="true" aria-label="Loading paper viewer">
      <div className="lg:col-span-6 space-y-3">
        <div className="h-14 rounded-[12px] border border-[#D9DEE5] bg-white px-4 flex items-center gap-3">
          <div className="h-9 w-9 rounded-[8px] bg-[#F1F3F5] animate-pulse" />
          <div className="flex-1 space-y-1.5">
            <div className="h-4 w-3/4 rounded bg-[#E5E9EF] animate-pulse" />
            <div className="h-3 w-1/2 rounded bg-[#F1F3F5] animate-pulse" />
          </div>
        </div>
        <div className="aspect-[3/4] w-full rounded-[12px] border border-[#D9DEE5] bg-white p-4">
          <div className="h-full w-full rounded-[8px] bg-[#F7F7F4] animate-pulse" />
        </div>
      </div>
      <div className="lg:col-span-6 space-y-4">
        <div className="rounded-[12px] border border-[#D9DEE5] bg-white p-5 space-y-3">
          <div className="h-5 w-44 rounded bg-[#E5E9EF] animate-pulse" />
          <div className="h-4 w-full rounded bg-[#F1F3F5] animate-pulse" />
          <div className="h-4 w-5/6 rounded bg-[#F1F3F5] animate-pulse" />
          <div className="h-4 w-4/5 rounded bg-[#F1F3F5] animate-pulse" />
          <div className="h-24 w-full rounded-[8px] bg-[#F7F7F4] animate-pulse" />
        </div>
      </div>
    </div>
  );
}

export function SyllabusGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label="Loading syllabi"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex flex-col rounded-[12px] border border-[#D9DEE5] bg-white p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="h-5 w-20 rounded-[6px] bg-[#E5E9EF] animate-pulse" />
            <div className="h-4 w-12 rounded bg-[#F1F3F5] animate-pulse" />
          </div>
          <div className="h-5 w-4/5 rounded bg-[#E5E9EF] animate-pulse" />
          <div className="h-3.5 w-full rounded bg-[#F1F3F5] animate-pulse" />
          <div className="h-3.5 w-2/3 rounded bg-[#F1F3F5] animate-pulse" />
          <div className="pt-3 border-t border-[#D9DEE5] flex justify-between">
            <div className="h-4 w-24 rounded bg-[#E5E9EF] animate-pulse" />
            <div className="h-4 w-16 rounded bg-[#F1F3F5] animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DocsListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading documentation">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-[12px] border border-[#D9DEE5] bg-white p-4 space-y-2">
          <div className="h-4 w-1/3 rounded bg-[#E5E9EF] animate-pulse" />
          <div className="h-3 w-3/4 rounded bg-[#F1F3F5] animate-pulse" />
        </div>
      ))}
    </div>
  );
}

export function AdminTableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div
      className="rounded-[12px] border border-[#D9DEE5] bg-white divide-y divide-[#D9DEE5] overflow-hidden"
      aria-busy="true"
      aria-label="Loading table rows"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 px-4 py-3.5">
          <div className="space-y-1.5 flex-1">
            <div className="h-4 w-1/2 rounded bg-[#E5E9EF] animate-pulse" />
            <div className="h-3 w-1/3 rounded bg-[#F1F3F5] animate-pulse" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-16 rounded-[8px] bg-[#F1F3F5] animate-pulse" />
            <div className="h-8 w-16 rounded-[8px] bg-[#E5E9EF] animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PageRouteSkeleton() {
  return (
    <div className={cn(HOME_CONTAINER_CLASS, "py-10")} aria-busy="true" aria-label="Loading page">
      <div className="space-y-5">
        <div className="h-7 w-1/3 rounded-[8px] bg-[#E5E9EF] animate-pulse" />
        <div className="h-4 w-1/2 rounded-[8px] bg-[#F1F3F5] animate-pulse" />
        <QuestionFeedSkeleton count={3} />
      </div>
    </div>
  );
}
