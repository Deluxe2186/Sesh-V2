import { useId } from 'react';

/** One part of a spot page: a ruled line, a heading, and whatever follows. */
export default function SpotSection({
  title,
  aside,
  children,
}: {
  title: string;
  /** Sits on the right of the heading. */
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="border-t pt-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id={id} className="font-display text-xl font-bold leading-snug">
          {title}
        </h2>
        {aside}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}
