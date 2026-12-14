export default function AppLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-[60vh] items-center justify-center"
    >
      <div className="flex flex-col items-center gap-3 text-muted">
        {/* The board stays put; the curb scrolls past it. */}
        <div className="sesh-scene relative h-32 w-72 max-w-[85vw] overflow-hidden">
          {/* the curb: top face, ink edges, hatched side, the odd crack */}
          <span className="sesh-ground absolute inset-x-0 bottom-0 h-5" aria-hidden="true" />
          {/* halftone shadow under the board; stays put, shrinks as it pops */}
          <span className="sesh-shadow absolute bottom-[10px] left-1/2 h-2 w-[88px]" aria-hidden="true" />
          {/* a rock rolls in with the curb and passes under the board mid-kickflip */}
          <svg
            className="sesh-rock absolute bottom-[10px] left-1/2 h-4 w-[26px]"
            viewBox="0 0 26 16"
            aria-hidden="true"
          >
            <path
              d="M2 15.2C1.6 10.4 4.4 5.6 9 4.2c2.4-.8 3.6-2.6 6.4-2.4 4.2.3 7.2 4.4 8.3 8.6.5 1.9.6 3.4.3 4.8Z"
              className="sesh-rock-body"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M8.5 7.6c1.4-1.2 2.6-1.6 3.8-1.7" className="sesh-rock-shine" strokeWidth="1.4" strokeLinecap="round" fill="none" />
          </svg>
          {/* the board, centred, wheels resting on the curb's top face */}
          <div className="absolute bottom-[11px] left-1/2 h-[105px] w-[108px] -translate-x-1/2">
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
