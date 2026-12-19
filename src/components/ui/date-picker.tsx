import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type InputHTMLAttributes,
} from 'react';
import { Popover as P } from 'radix-ui';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/style.css';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { bindHiddenInput } from './hidden-input';

type Kind = 'date' | 'datetime-local';
type Parts = { y: number; m: number; d: number; h: number; min: number };

const pad = (n: number) => String(n).padStart(2, '0');

function parse(value: string): Parts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value);
  if (!m) return null;
  return { y: +m[1], m: +m[2], d: +m[3], h: m[4] ? +m[4] : 9, min: m[5] ? +m[5] : 0 };
}

function serialize(p: Parts, kind: Kind) {
  const date = `${p.y}-${pad(p.m)}-${pad(p.d)}`;
  return kind === 'date' ? date : `${date}T${pad(p.h)}:${pad(p.min)}`;
}

function display(p: Parts, kind: Kind) {
  const d = new Date(p.y, p.m - 1, p.d, p.h, p.min);
  return new Intl.DateTimeFormat(
    undefined,
    kind === 'date' ? { dateStyle: 'medium' } : { dateStyle: 'medium', timeStyle: 'short' },
  ).format(d);
}

function nowParts(): Parts {
  const n = new Date();
  return {
    y: n.getFullYear(),
    m: n.getMonth() + 1,
    d: n.getDate(),
    h: n.getHours(),
    min: Math.floor(n.getMinutes() / 5) * 5,
  };
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

function TimeColumn({
  label,
  values,
  selected,
  onPick,
}: {
  label: string;
  values: number[];
  selected: number;
  onPick: (n: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Scroll only this column (scrollIntoView would also scroll the dialog behind the popover).
    const list = ref.current;
    const el = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (list && el) list.scrollTop = el.offsetTop - list.clientHeight / 2 + el.offsetHeight / 2;
  }, [selected]);
  const list = values.includes(selected) ? values : [...values, selected].sort((a, b) => a - b);
  return (
    <div
      ref={ref}
      role="listbox"
      aria-label={label}
      className="h-[17.5rem] w-14 overflow-y-auto overscroll-contain rounded-xl bg-muted-2 p-1"
    >
      {list.map((n) => (
        <button
          key={n}
          type="button"
          role="option"
          aria-selected={n === selected}
          onClick={() => onPick(n)}
          className={cn(
            'tabular block w-full rounded-lg py-1.5 text-center text-sm transition-colors',
            n === selected ? 'bg-ink font-medium text-lime' : 'hover:bg-muted',
          )}
        >
          {pad(n)}
        </button>
      ))}
    </div>
  );
}

export type DateFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  type?: Kind;
};

/**
 * Date / date-time picker (react-day-picker in a Radix popover). Same contract as
 * `<input type="date|datetime-local">`: string values `yyyy-MM-dd` / `yyyy-MM-ddTHH:mm`,
 * `onChange(e)` with `e.target.value`, and works with react-hook-form's `register()`.
 */
export const DateField = forwardRef<HTMLInputElement, DateFieldProps>(function DateField(
  {
    type = 'date',
    value,
    defaultValue,
    onChange,
    onBlur,
    name,
    id,
    disabled,
    className,
    placeholder,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
  },
  ref,
) {
  const controlled = value !== undefined;
  const [inner, setInner] = useState(() => String(defaultValue ?? ''));
  const current = controlled ? String(value ?? '') : inner;
  const parts = parse(current);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState<Date>(() =>
    parts ? new Date(parts.y, parts.m - 1, 1) : new Date(),
  );
  const hiddenRef = useRef<HTMLInputElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const setHidden = useCallback(
    (el: HTMLInputElement | null) => {
      hiddenRef.current = el;
      bindHiddenInput(el, setInner, () => triggerRef.current?.focus());
      if (typeof ref === 'function') ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );

  const emit = (next: string) => {
    const el = hiddenRef.current;
    if (el) el.value = next;
    else setInner(next);
    const target = el ?? ({ name, value: next } as HTMLInputElement);
    onChange?.({ target, currentTarget: target, type: 'change' } as unknown as ChangeEvent<
      HTMLInputElement,
      HTMLInputElement
    >);
  };

  const onOpenChange = (o: boolean) => {
    setOpen(o);
    if (o) setMonth(parts ? new Date(parts.y, parts.m - 1, 1) : new Date());
    else if (hiddenRef.current)
      onBlur?.({ target: hiddenRef.current, type: 'blur' } as unknown as FocusEvent<
        HTMLInputElement,
        HTMLInputElement
      >);
  };

  const pickDay = (day: Date | undefined) => {
    if (!day) return;
    const base = parts ?? nowParts();
    emit(
      serialize({ ...base, y: day.getFullYear(), m: day.getMonth() + 1, d: day.getDate() }, type),
    );
    if (type === 'date') onOpenChange(false);
  };

  const setTime = (patch: Partial<Parts>) =>
    emit(serialize({ ...(parts ?? nowParts()), ...patch }, type));

  const selectedDay = parts ? new Date(parts.y, parts.m - 1, parts.d) : undefined;

  return (
    <>
      <P.Root open={open} onOpenChange={onOpenChange}>
        <div className="relative">
          <P.Trigger
            ref={triggerRef}
            id={id}
            type="button"
            disabled={disabled}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-describedby={ariaDescribedBy}
            aria-invalid={ariaInvalid}
            className={cn(
              'flex h-12 w-full min-w-0 items-center gap-2.5 rounded-2xl border border-line bg-surface pr-10 pl-4 text-left text-[15px] text-text transition-colors hover:border-subtle/50 focus:outline-none focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/10 disabled:cursor-not-allowed disabled:bg-muted-2 disabled:text-subtle aria-[invalid=true]:border-coral data-[state=open]:border-ink data-[state=open]:ring-2 data-[state=open]:ring-ink/10',
              className,
            )}
          >
            <CalendarDays className="h-4 w-4 shrink-0 text-subtle" aria-hidden />
            <span className={cn('min-w-0 flex-1 truncate', !parts && 'text-subtle')}>
              {parts
                ? display(parts, type)
                : (placeholder ?? (type === 'date' ? 'Pick a date' : 'Pick date & time'))}
            </span>
          </P.Trigger>
          {parts && !disabled && (
            <button
              type="button"
              onClick={() => emit('')}
              aria-label="Clear date"
              className="absolute top-1/2 right-2.5 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-subtle hover:bg-muted hover:text-text"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          )}
        </div>
        <P.Portal>
          <P.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            className="pop-anim z-[60] rounded-3xl border border-line bg-surface p-3 shadow-pop focus:outline-none"
          >
            <div className="flex gap-3">
              <DayPicker
                mode="single"
                selected={selectedDay}
                onSelect={pickDay}
                month={month}
                onMonthChange={setMonth}
                showOutsideDays
                fixedWeeks
                autoFocus
                className="fs-calendar"
                components={{
                  Chevron: ({ orientation, className: c }) =>
                    orientation === 'left' ? (
                      <ChevronLeft className={cn('h-4 w-4', c)} aria-hidden />
                    ) : (
                      <ChevronRight className={cn('h-4 w-4', c)} aria-hidden />
                    ),
                }}
              />
              {type === 'datetime-local' && (
                <div className="flex flex-col gap-1.5 border-l border-line pl-3">
                  <p className="px-1 text-xs font-medium text-subtle">Time</p>
                  <div className="flex gap-1.5">
                    <TimeColumn
                      label="Hour"
                      values={HOURS}
                      selected={parts?.h ?? nowParts().h}
                      onPick={(h) => setTime({ h })}
                    />
                    <TimeColumn
                      label="Minute"
                      values={MINUTES}
                      selected={parts?.min ?? nowParts().min}
                      onPick={(min) => setTime({ min })}
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2.5">
              <button
                type="button"
                onClick={() => {
                  const n = nowParts();
                  emit(
                    serialize(type === 'date' ? n : { ...n, min: new Date().getMinutes() }, type),
                  );
                  setMonth(new Date());
                  if (type === 'date') onOpenChange(false);
                }}
                className="rounded-full px-3 py-1.5 text-sm font-medium hover:bg-muted"
              >
                {type === 'date' ? 'Today' : 'Now'}
              </button>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    emit('');
                    onOpenChange(false);
                  }}
                  className="rounded-full px-3 py-1.5 text-sm text-subtle-2 hover:bg-muted"
                >
                  Clear
                </button>
                {type === 'datetime-local' && (
                  <button
                    type="button"
                    onClick={() => onOpenChange(false)}
                    className="rounded-full bg-ink px-4 py-1.5 text-sm font-medium text-white hover:bg-ink-2"
                  >
                    Done
                  </button>
                )}
              </div>
            </div>
          </P.Content>
        </P.Portal>
      </P.Root>
      <input type="hidden" ref={setHidden} name={name} defaultValue={current} />
    </>
  );
});
