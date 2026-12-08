export function PanelSkeleton({ label }: { label: string }) {
  return (
    <div
      className="h-36 animate-pulse rounded-2xl border border-[#DCE6F5] bg-[#EEF3FA]"
      aria-busy="true"
      aria-label={label}
    />
  );
}
