import { useId } from 'react';
import { Switch } from '@/components/ui/switch';

/** A group of settings: name on the left, controls on the right (stacked on phones). */
export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="grid gap-x-12 gap-y-3 border-t py-8 md:grid-cols-[220px_minmax(0,1fr)]"
    >
      <div>
        <h2 id={id} className="font-display text-xl font-bold leading-snug">
          {title}
        </h2>
        <p className="mt-1 text-[15px] text-muted">{description}</p>
      </div>
      <div className="min-w-0 divide-y md:-mt-4">{children}</div>
    </section>
  );
}

/** One setting: what it does, and the control for it. */
export function SettingRow({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  /** Extra detail under the row. */
  children?: React.ReactNode;
}) {
  return (
    <div className="py-4">
      <div className="flex items-center justify-between gap-5">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">{title}</p>
          {description && <p className="mt-0.5 text-[15px] text-muted">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </div>
  );
}

export function SwitchRow({
  title,
  description,
  checked,
  onChange,
  disabled,
  children,
}: {
  title: string;
  description: React.ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <SettingRow
      title={title}
      description={description}
      action={
        <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={title} />
      }
    >
      {children}
    </SettingRow>
  );
}
