/** Route skeleton shaped like the Work Center so the page does not jump when data arrives. */
export default function WorkCenterLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="space-y-2">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-[#E8EEF8]" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded bg-[#EEF3FA]" />
      </div>
      <div className="h-14 animate-pulse rounded-2xl bg-[#EEF3FA]" />
      <div className="h-28 animate-pulse rounded-2xl bg-white" />
      <div className="overflow-hidden rounded-2xl border border-[#DCE6F5] bg-white">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="flex items-center gap-4 border-b border-[#DCE6F5] px-4 py-4 last:border-0">
            <div className="flex-1 space-y-2">
              <div className="h-4 w-40 animate-pulse rounded bg-[#EEF3FA]" />
              <div className="h-3 w-56 max-w-full animate-pulse rounded bg-[#F3F6FB]" />
            </div>
            <div className="hidden h-4 w-24 animate-pulse rounded bg-[#EEF3FA] md:block" />
            <div className="hidden h-5 w-20 animate-pulse rounded-lg bg-[#EEF3FA] md:block" />
            <div className="hidden h-5 w-16 animate-pulse rounded-lg bg-[#EEF3FA] md:block" />
            <div className="hidden h-4 w-24 animate-pulse rounded bg-[#EEF3FA] lg:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
