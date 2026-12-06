// Marks test builds so a preview is never mistaken for the live app.
// Shown when NEXT_PUBLIC_SESH_ENV=staging, which netlify.toml sets for
// deploy previews and branch deploys.
export function StagingBadge() {
  if (process.env.NEXT_PUBLIC_SESH_ENV !== 'staging') return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed left-1/2 top-1 z-[9999] -translate-x-1/2 rounded-full bg-amber-400 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-black shadow"
    >
      Test build · test data
    </div>
  );
}
