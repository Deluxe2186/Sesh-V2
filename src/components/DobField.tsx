'use client';

import { useRef, useState } from 'react';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const boxClass =
  'h-12 w-full min-w-0 rounded-[14px] border border-input bg-surface px-3.5 text-base outline-none placeholder:text-muted transition-colors focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground';

/**
 * Date of birth as day, month and year. Month is picked by name, so day and
 * month cannot be mixed up. Reports yyyy-mm-dd, or '' until all three are filled.
 */
export default function DobField({
  onChange,
  error,
}: {
  onChange: (value: string) => void;
  error?: string;
}) {
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const monthRef = useRef<HTMLSelectElement>(null);

  function update(d: string, m: string, y: string) {
    setDay(d);
    setMonth(m);
    setYear(y);
    onChange(d && m && y.length === 4 ? `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}` : '');
  }

  const border = error ? ' border-warning' : '';
  const digits = (v: string, max: number) => v.replace(/\D/g, '').slice(0, max);

  return (
    <fieldset aria-describedby="dob-help" className="flex flex-col gap-1.5">
      <legend className="mb-2 text-[15px] font-semibold">Date of birth</legend>
      <div className="grid grid-cols-[4.5rem_1fr_5.5rem] gap-2">
        <input
          aria-label="Day"
          inputMode="numeric"
          autoComplete="bday-day"
          placeholder="Day"
          value={day}
          onChange={(e) => {
            const d = digits(e.target.value, 2);
            update(d, month, year);
            if (d.length === 2) monthRef.current?.focus();
          }}
          className={boxClass + border}
        />
        <select
          ref={monthRef}
          aria-label="Month"
          autoComplete="bday-month"
          value={month}
          onChange={(e) => update(day, e.target.value, year)}
          className={boxClass + border + (month ? '' : ' text-muted')}
        >
          <option value="">Month</option>
          {MONTHS.map((name, i) => (
            <option key={name} value={String(i + 1)}>
              {name}
            </option>
          ))}
        </select>
        <input
          aria-label="Year"
          inputMode="numeric"
          autoComplete="bday-year"
          placeholder="Year"
          value={year}
          onChange={(e) => update(day, month, digits(e.target.value, 4))}
          className={boxClass + border}
        />
      </div>
      {error ? (
        <p id="dob-help" role="alert" className="text-sm font-medium text-warning">
          {error}
        </p>
      ) : (
        <p id="dob-help" className="text-sm text-muted">
          You must be 18 or older. We don&apos;t save your date of birth.
        </p>
      )}
    </fieldset>
  );
}
