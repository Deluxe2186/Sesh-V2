/**
 * Loading screen: a comic-book panel. The board stays in the middle and
 * kickflips now and then; the street scrolls past behind it in layers
 * (far skyline slowest, sidewalk at board speed, speed lines fastest),
 * which reads as the board rolling forward. Styles live in globals.css
 * under "LOADING SCREEN".
 *
 * Every layer is drawn in a 320x180 box. A layer is a tile repeated
 * side by side; sliding the row left by one tile width loops seamlessly.
 */

const VIEW_W = 320;

/** Repeat a tile enough times to cover the panel plus one extra tile. */
function Tiles({ width, children }: { width: number; children: React.ReactNode }) {
  const count = Math.ceil(VIEW_W / width) + 1;
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <g key={i} transform={`translate(${i * width} 0)`}>
          {children}
        </g>
      ))}
    </>
  );
}

// Far skyline, one 320-wide tile. [x, width, height] from the horizon (y=132).
const BUILDINGS: [number, number, number][] = [
  [0, 34, 52],
  [38, 22, 34],
  [64, 40, 70],
  [110, 26, 44],
  [140, 46, 58],
  [192, 20, 30],
  [216, 38, 78],
  [258, 28, 40],
  [290, 30, 56],
];

// Comic speed lines, one 320-wide tile. [x, y, length]
const SPEED_LINES: [number, number, number][] = [
  [10, 46, 56],
  [96, 70, 34],
  [150, 30, 70],
  [232, 88, 44],
  [270, 54, 40],
  [40, 104, 30],
];

// Stars for the night sky (hidden in light mode).
const STARS: [number, number][] = [
  [24, 22], [70, 40], [118, 16], [168, 34], [206, 12], [300, 30], [140, 58], [40, 62],
];

const HORIZON = 132; // where buildings and the fence stand
const KERB = 166; // near edge of the sidewalk

export default function AppLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-[60vh] items-center justify-center"
    >
      <div className="sk-scene relative w-80 max-w-[86vw]">
        {/* the comic panel */}
        <div className="sk-panel relative aspect-[16/9] overflow-hidden">
          <svg
            viewBox={`0 0 ${VIEW_W} 180`}
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <defs>
              {/* halftone dots, the comic print texture */}
              <pattern id="sk-dots" width="6" height="6" patternUnits="userSpaceOnUse">
                <circle cx="3" cy="3" r="1.3" className="sk-dot" />
              </pattern>
              <pattern id="sk-dots-fine" width="4" height="4" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="0.8" className="sk-ink-fill" />
              </pattern>
              {/* building windows */}
              <pattern id="sk-windows" width="9" height="11" patternUnits="userSpaceOnUse" x="3" y="4">
                <rect width="4" height="5" rx="0.6" className="sk-window" />
              </pattern>
              {/* dots fade in toward the horizon */}
              <linearGradient id="sk-fade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0.25" stopColor="#fff" stopOpacity="0" />
                <stop offset="1" stopColor="#fff" stopOpacity="1" />
              </linearGradient>
              <mask id="sk-sky-mask" maskUnits="userSpaceOnUse" x="0" y="0" width={VIEW_W} height={HORIZON}>
                <rect width={VIEW_W} height={HORIZON} fill="url(#sk-fade)" />
              </mask>
            </defs>

            {/* SKY (still) */}
            <rect width={VIEW_W} height="180" className="sk-sky" />
            <rect width={VIEW_W} height={HORIZON} fill="url(#sk-dots)" mask="url(#sk-sky-mask)" />
            <g className="sk-stars">
              {STARS.map(([x, y]) => (
                <path
                  key={`${x}-${y}`}
                  d={`M${x} ${y - 3}L${x + 0.9} ${y - 0.9}L${x + 3} ${y}L${x + 0.9} ${y + 0.9}L${x} ${y + 3}L${x - 0.9} ${y + 0.9}L${x - 3} ${y}L${x - 0.9} ${y - 0.9}Z`}
                  className="sk-star"
                />
              ))}
            </g>
            {/* sun by day, moon by night */}
            <g>
              <circle cx="246" cy="62" r="30" className="sk-sun sk-ink-stroke" strokeWidth="2.5" />
              <circle cx="246" cy="62" r="30" fill="url(#sk-dots-fine)" opacity="0.18" />
              <path d="M222 52a26 26 0 0 1 18-16" fill="none" className="sk-shine" strokeWidth="3" strokeLinecap="round" />
            </g>

            {/* FAR SKYLINE (slow) */}
            <g className="sk-layer sk-far">
              <Tiles width={VIEW_W}>
                {BUILDINGS.map(([x, w, h]) => (
                  <g key={x}>
                    <rect x={x} y={HORIZON - h} width={w} height={h} className="sk-building sk-ink-stroke" strokeWidth="2" />
                    <rect x={x + 4} y={HORIZON - h + 6} width={w - 8} height={h - 12} fill="url(#sk-windows)" />
                  </g>
                ))}
              </Tiles>
            </g>

            {/* STREET: fence and lamp (medium) */}
            <g className="sk-layer sk-mid">
              <Tiles width={160}>
                {/* fence rails and posts */}
                <path d="M0 114H160M0 124H160" className="sk-ink-stroke" strokeWidth="2" />
                {[8, 48, 88, 128].map((x) => (
                  <rect key={x} x={x} y="108" width="5" height={HORIZON - 108} rx="1" className="sk-post sk-ink-stroke" strokeWidth="1.5" />
                ))}
                {/* street lamp */}
                <rect x="104" y="58" width="5" height={HORIZON - 58} className="sk-post sk-ink-stroke" strokeWidth="1.5" />
                <path d="M106.5 60c0-10 8-12 16-10" fill="none" className="sk-ink-stroke" strokeWidth="3" strokeLinecap="round" />
                <path d="M116 50h14l-3 7h-8z" className="sk-lamp sk-ink-stroke" strokeWidth="1.5" strokeLinejoin="round" />
                <path d="M118 58l-8 24h26l-8-24z" className="sk-beam" />
              </Tiles>
            </g>

            {/* SIDEWALK in perspective (board speed) */}
            <g className="sk-layer sk-ground">
              <Tiles width={80}>
                {/* top surface */}
                <rect x="0" y={HORIZON} width="80" height={KERB - HORIZON} className="sk-walk" />
                <rect x="0" y={150} width="80" height={KERB - 150} fill="url(#sk-dots)" opacity="0.55" />
                {/* kerb face */}
                <rect x="0" y={KERB} width="80" height={180 - KERB} className="sk-kerb" />
                {/* slab joint, slanted for depth, running down the kerb */}
                <path d={`M64 ${HORIZON}L50 ${KERB}V180`} fill="none" className="sk-ink-stroke" strokeWidth="1.5" />
                {/* crack */}
                <path d="M18 141l5 3-3 4 6 3" fill="none" className="sk-ink-stroke" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                {/* edges */}
                <path d={`M0 ${HORIZON}H80M0 ${KERB}H80`} className="sk-ink-stroke" strokeWidth="2.5" />
              </Tiles>
            </g>

            {/* SPEED LINES (fastest) */}
            <g className="sk-layer sk-speed">
              <Tiles width={VIEW_W}>
                {SPEED_LINES.map(([x, y, len]) => (
                  <path key={`${x}-${y}`} d={`M${x} ${y}h${len}`} className="sk-speed-line" strokeWidth="2" strokeLinecap="round" />
                ))}
              </Tiles>
            </g>
          </svg>

          {/* the board, centred, wheels on the sidewalk */}
          <div className="absolute bottom-[15.5%] left-1/2 aspect-[108/105] w-[33.75%] -translate-x-1/2">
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

        {/* comic caption box */}
        <p className="sk-caption absolute -bottom-4 left-3 px-2.5 py-1 font-display text-sm font-bold">
          Loading the session…
        </p>
      </div>
    </div>
  );
}
