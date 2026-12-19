import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/utils';
import { DateField } from './date-picker';

export { Select } from './select';

const fieldBase =
  'w-full rounded-2xl border border-line bg-surface px-4 text-[15px] text-text placeholder:text-subtle transition-colors focus:border-ink focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-ink/10 disabled:bg-muted-2 disabled:text-subtle aria-[invalid=true]:border-coral';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, type, ...props }, ref) {
    // Date inputs get the custom calendar picker instead of the browser's native one.
    if (type === 'date' || type === 'datetime-local')
      return (
        <DateField
          ref={ref}
          type={type as 'date' | 'datetime-local'}
          className={className}
          {...props}
        />
      );
    return <input type={type} ref={ref} className={cn(fieldBase, 'h-12', className)} {...props} />;
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(fieldBase, 'min-h-24 py-3 leading-relaxed', className)}
      {...props}
    />
  );
});

type FieldProps = {
  label: string;
  error?: string;
  hint?: ReactNode;
  className?: string;
  children: (props: {
    id: string;
    'aria-invalid'?: boolean;
    'aria-describedby'?: string;
  }) => ReactNode;
};

/** Label + control + hint/error wiring (errors are announced via aria-describedby + role=alert). */
export function Field({ label, error, hint, className, children }: FieldProps) {
  const id = useId();
  const descId = `${id}-desc`;
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className="block text-sm font-medium text-text">
        {label}
      </label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error || hint ? descId : undefined,
      })}
      {error ? (
        <p id={descId} role="alert" className="text-sm text-coral">
          {error}
        </p>
      ) : hint ? (
        <p id={descId} className="text-sm text-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-2xl bg-coral-soft px-4 py-3 text-sm text-[#a3122b]">
      {message}
    </div>
  );
}
