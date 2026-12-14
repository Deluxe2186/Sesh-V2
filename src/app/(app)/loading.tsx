export default function AppLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-[60vh] items-center justify-center"
    >
      <div className="flex flex-col items-center gap-2 text-muted">
        {/*
          One drawn animation: the board rolls along a curb and kickflips over
          a rock. Light and dark mode each have their own drawing, chosen in
          globals.css, so only the one on screen is downloaded. With reduced
          motion on, a still frame is shown instead.
        */}
        <div className="sesh-kickflip w-[220px] max-w-[70vw]" aria-hidden="true" />
        <span className="text-sm dark:text-accent">Loading the session…</span>
      </div>
    </div>
  );
}
