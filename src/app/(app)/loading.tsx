export default function AppLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-[60vh] items-center justify-center"
    >
      <div className="flex flex-col items-center gap-4 text-muted">
        <div className="sesh-ride relative h-12 w-56 max-w-[70vw] overflow-hidden">
          <svg
            className="sesh-board absolute bottom-[3px] left-0 h-8 w-16 text-accent"
            viewBox="0 0 64 32"
            fill="none"
            aria-hidden="true"
          >
            {/* deck with kicked nose and tail */}
            <path
              d="M4 14 Q6 20 12 20 H52 Q58 20 60 14"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {/* trucks */}
            <path d="M16 22 h8 M40 22 h8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            {/* wheels */}
            <g className="sesh-wheel" style={{ transformOrigin: '20px 27px' }}>
              <circle cx="20" cy="27" r="4" className="fill-foreground" />
              <path d="M20 24 v6" className="stroke-background" strokeWidth="1.5" />
            </g>
            <g className="sesh-wheel" style={{ transformOrigin: '44px 27px' }}>
              <circle cx="44" cy="27" r="4" className="fill-foreground" />
              <path d="M44 24 v6" className="stroke-background" strokeWidth="1.5" />
            </g>
          </svg>
          {/* ground */}
          <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-border" />
        </div>
        <span className="text-sm">Loading the session…</span>
      </div>
    </div>
  );
}
