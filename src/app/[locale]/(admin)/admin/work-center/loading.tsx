export default function WorkCenterLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-8 w-48 animate-pulse rounded-lg bg-[#E8EEF8]" />
      <div className="h-4 w-80 max-w-full animate-pulse rounded bg-[#EEF3FA]" />
      <div className="h-12 animate-pulse rounded-2xl bg-[#EEF3FA]" />
      <div className="h-14 animate-pulse rounded-2xl bg-white" />
      <div className="h-80 animate-pulse rounded-2xl bg-[#EEF3FA]" />
    </div>
  );
}
