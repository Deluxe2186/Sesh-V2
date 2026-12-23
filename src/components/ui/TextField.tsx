import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface TextFieldProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** Sits inside the field, on the right. */
  trailing?: React.ReactNode;
}

/** Label, input and error in one. */
export function TextField({
  id,
  label,
  value,
  onChange,
  error,
  trailing,
  className,
  ...props
}: TextFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[15px] font-semibold">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(error && 'border-warning', Boolean(trailing) && 'pr-12', className)}
          {...props}
        />
        {trailing}
      </div>
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-warning">
          {error}
        </p>
      )}
    </div>
  );
}
