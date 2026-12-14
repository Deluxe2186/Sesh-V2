export default function AppLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-[60vh] items-center justify-center"
    >
      <div className="flex flex-col items-center gap-4 text-muted">
        <div className="relative h-20 w-64 overflow-hidden">
          {/* rolls across the track */}
          <div className="sesh-board absolute bottom-[3px] left-0 h-[53px] w-24">
            {/* steps through the kickflip frames, and lifts off for the trick */}
            <div
              className="sesh-flip h-full w-full bg-no-repeat"
              style={{
                backgroundImage: 'url(/loading/kickflip.webp)',
                backgroundSize: '1200% 100%',
              }}
              aria-hidden="true"
            />
          </div>
          {/* ground */}
          <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-border" />
        </div>
        <span className="text-sm">Loading the session…</span>
      </div>
    </div>
  );
}
