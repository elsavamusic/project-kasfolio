import { KasfolioLoadingPill } from "@/components/kasfolio-loader-3d";

export default function AppLoading() {
  return (
    <div className="relative min-h-[55vh]" aria-busy="true" aria-label="Memuat halaman Kasfolio...">
      <div className="space-y-4 opacity-50 animate-pulse">
        <div className="flex items-center justify-between gap-3">
          <div className="h-7 w-44 rounded-xl bg-surface" />
          <div className="h-9 w-28 rounded-2xl bg-surface" />
        </div>
        <div className="h-36 rounded-2xl border border-line bg-surface/75" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="h-28 rounded-2xl border border-line bg-surface/75" />
          <div className="h-28 rounded-2xl border border-line bg-surface/75" />
        </div>
        <div className="h-44 rounded-2xl border border-line bg-surface/65" />
      </div>

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4">
        <KasfolioLoadingPill label="Memuat halaman Kasfolio..." />
      </div>
    </div>
  );
}
