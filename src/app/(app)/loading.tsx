export default function AppLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-[60vh] items-center justify-center"
    >
      <div className="flex flex-col items-center gap-3 text-muted">
        {/* The board stays put; the world scrolls past it. */}
        <div className="sesh-scene relative h-32 w-72 max-w-[85vw] overflow-hidden">
          {/* halftone puffs and sparkles, drifting slower than the ground for depth */}
          <span className="sesh-far absolute inset-x-0 top-0 h-14" aria-hidden="true" />
          {/* the ledge: inked edge, halftone, joints and pebbles rolling by */}
          <span className="sesh-ground absolute inset-x-0 bottom-0 h-[26px]" aria-hidden="true" />
          {/* the board, centred, wheels on the ledge's edge, kickflipping now and then */}
          <div className="absolute bottom-[21px] left-1/2 h-[105px] w-[108px] -translate-x-1/2">
            <div
              className="sesh-flip h-full w-full bg-no-repeat"
              style={{
                backgroundImage: 'url(/loading/kickflip.webp)',
                backgroundSize: '1200% 100%',
              }}
              aria-hidden="true"
            />
          </div>
        </div>
        <span className="text-sm">Loading the session…</span>
      </div>
    </div>
  );
}
