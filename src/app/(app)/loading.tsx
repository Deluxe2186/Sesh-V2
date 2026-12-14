export default function AppLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-[60vh] items-center justify-center"
    >
      <div className="flex flex-col items-center gap-4 text-muted">
        {/* The board stays put; the world scrolls past it. */}
        <div className="sesh-scene relative h-32 w-64 max-w-[80vw] overflow-hidden">
          {/* far-off specks, slower than the ground for depth */}
          <span className="sesh-far absolute inset-x-0 top-3 h-6" aria-hidden="true" />
          {/* the board, centred, kickflipping now and then */}
          <div className="absolute bottom-[3px] left-1/2 h-[105px] w-[108px] -translate-x-1/2">
            <div
              className="sesh-flip h-full w-full bg-no-repeat"
              style={{
                backgroundImage: 'url(/loading/kickflip.webp)',
                backgroundSize: '1200% 100%',
              }}
              aria-hidden="true"
            />
          </div>
          {/* ground line, with cracks and pebbles rolling by underneath */}
          <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-border" />
        </div>
        <span className="sesh-ground -mt-4 block h-2 w-64 max-w-[80vw]" aria-hidden="true" />
        <span className="text-sm">Loading the session…</span>
      </div>
    </div>
  );
}
