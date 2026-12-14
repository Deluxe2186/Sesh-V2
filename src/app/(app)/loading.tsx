export default function AppLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-[60vh] items-center justify-center"
    >
      <div className="flex flex-col items-center gap-2 text-muted">
        {/*
          The whole scene is one drawn animation: the board rolls along a
          curb and kickflips over a rock. Its colours are the same in light
          and dark mode; only the page behind it changes.
          With reduced motion on, the browser picks the still frame instead.
        */}
        <picture className="sesh-scene block w-[220px] max-w-[70vw]">
          <source media="(prefers-reduced-motion: reduce)" srcSet="/loading/kickflip-still.webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/loading/kickflip-rolling.webp"
            alt=""
            width={330}
            height={300}
            className="block h-auto w-full"
            decoding="async"
          />
        </picture>
        <span className="text-sm">Loading the session…</span>
      </div>
    </div>
  );
}
