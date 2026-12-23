/**
 * "The line": a side-on drawing of a spot, built from its obstacles.
 *
 * Skaters call a run of tricks through a spot a line. Each obstacle here is
 * two strokes that start and end at ground level: the thing itself, and the
 * path a board takes over it. Put end to end they draw the whole spot.
 *
 * Paths are relative SVG commands. x runs right, y runs down, ground is 0.
 */
export interface Segment {
  /** Width in drawing units. Both strokes travel exactly this far. */
  width: number;
  /** The ground and the obstacle. */
  shape: string;
  /** Extra parts that do not touch the ground line (a rail and its posts). */
  detail?: string;
  /** What the wheels do. */
  ride: string;
}

const SEGMENTS: Record<string, Segment> = {
  Flatground: { width: 72, shape: 'h72', ride: 'h20 q16 -20 32 0 h20' },
  Stairs: {
    width: 88,
    shape: 'h6 l22 -30 h20 v7.5 h9 v7.5 h9 v7.5 h9 v7.5 h13',
    ride: 'h6 l22 -30 h10 c14 -8 22 2 32 16 q9 14 18 14',
  },
  Ramp: {
    width: 76,
    shape: 'h8 c22 0 34 -12 36 -38 h16 v38 h16',
    ride: 'h8 c22 0 34 -12 36 -38 q5 -14 12 -4 c6 8 12 42 20 42',
  },
  Rail: {
    width: 84,
    shape: 'h84',
    detail: 'M14 -19 H70 M22 -19 V0 M62 -19 V0',
    ride: 'q7 -13 16 -21 h50 q9 6 18 21',
  },
  Ledge: {
    width: 76,
    shape: 'h14 v-15 h48 v15 h14',
    ride: 'h4 q6 -20 14 -17 h42 q8 -2 16 17',
  },
  Gap: { width: 72, shape: 'h20 v24 h32 v-24 h20', ride: 'h14 q22 -34 44 0 h14' },
  Bank: { width: 84, shape: 'h6 l28 -26 h16 l28 26 h6', ride: 'h6 l28 -26 h16 l28 26 h6' },
  'Manual pad': {
    width: 80,
    shape: 'h12 v-8 h56 v8 h12',
    ride: 'h4 q6 -13 14 -10 h46 q8 -1 16 10',
  },
  Bowl: {
    width: 92,
    shape: 'h10 c2 18 10 27 24 27 h24 c14 0 22 -9 24 -27 h10',
    ride: 'h10 c2 18 10 27 24 27 h24 c14 0 22 -9 24 -27 h10',
  },
};

/** Spots can carry obstacles people typed in. Those roll over as a small box. */
const CUSTOM: Segment = {
  width: 72,
  shape: 'h18 l6 -14 h24 l6 14 h18',
  ride: 'h18 l6 -14 h24 l6 14 h18',
};

export function segmentFor(obstacle: string): Segment {
  return SEGMENTS[obstacle] ?? CUSTOM;
}

export interface Line {
  width: number;
  shape: string;
  detail: string;
  ride: string;
  /** Where each obstacle sits, as a share of the width, for its label. */
  stops: { obstacle: string; centre: number }[];
}

export function buildLine(obstacles: string[]): Line {
  const list = obstacles.length > 0 ? obstacles : ['Flatground'];
  const parts = list.map(segmentFor);
  const width = parts.reduce((sum, part) => sum + part.width, 0);
  let x = 0;
  const details: string[] = [];
  const stops: Line['stops'] = [];
  parts.forEach((part, i) => {
    if (part.detail) details.push(shiftX(part.detail, x));
    stops.push({ obstacle: list[i], centre: (x + part.width / 2) / width });
    x += part.width;
  });
  return {
    width,
    shape: parts.map((p) => p.shape).join(' '),
    detail: details.join(' '),
    ride: parts.map((p) => p.ride).join(' '),
    stops,
  };
}

/** Details use only absolute M x y, H x and V y, so only the x values move. */
function shiftX(path: string, dx: number): string {
  return path.replace(/([MH])(-?[\d.]+)/g, (_, cmd: string, x: string) => `${cmd}${Number(x) + dx}`);
}
