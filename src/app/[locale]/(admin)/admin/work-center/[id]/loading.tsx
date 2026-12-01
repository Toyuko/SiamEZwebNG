export default function WorkCenterCaseLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-4">
        <div className="h-10 w-10 animate-pulse rounded-xl bg-[#E8EEF8]" />
        <div className="space-y-2">
          <div className="h-7 w-56 animate-pulse rounded-lg bg-[#E8EEF8]" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded bg-[#EEF3FA]" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="h-32 animate-pulse rounded-2xl bg-[#EEF3FA]" />
          <div className="h-48 animate-pulse rounded-2xl bg-[#EEF3FA]" />
          <div className="h-40 animate-pulse rounded-2xl bg-[#EEF3FA]" />
        </div>
        <div className="h-72 animate-pulse rounded-2xl bg-[#EEF3FA]" />
      </div>
    </div>
  );
}
