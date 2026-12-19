import {
  Children,
  Fragment,
  forwardRef,
  isValidElement,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { Select as S } from 'radix-ui';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { bindHiddenInput } from './hidden-input';

/** Radix Select items can't use "" as a value, so the empty option is mapped to this. */
const EMPTY = '__empty__';

type Option = { value: string; label: ReactNode; text: string; disabled?: boolean };

function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

/** Reads `<option>` children (also inside fragments, arrays and `<optgroup>`) into a flat list. */
function collectOptions(children: ReactNode, out: Option[] = []): Option[] {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const el = child as ReactElement<{
      value?: string | number;
      children?: ReactNode;
      disabled?: boolean;
    }>;
    if (el.type === Fragment || el.type === 'optgroup') {
      collectOptions(el.props.children, out);
      return;
    }
    if (el.type !== 'option') return;
    const text = textOf(el.props.children);
    out.push({
      value: el.props.value != null ? String(el.props.value) : text,
      label: text,
      text,
      disabled: el.props.disabled,
    });
  });
  return out;
}

export type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> & {
  /** `field` matches text inputs; `pill` is the compact rounded control used in toolbars. */
  variant?: 'field' | 'pill';
  /** Class for the floating list. */
  contentClassName?: string;
};

/**
 * Accessible custom dropdown (Radix Select) with the same API as a native `<select>`:
 * `<option>` children, `value`/`onChange(e)` or react-hook-form's `{...register('x')}`.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    className,
    contentClassName,
    children,
    value,
    defaultValue,
    onChange,
    onBlur,
    name,
    id,
    disabled,
    variant = 'field',
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
    title,
  },
  ref,
) {
  const options = useMemo(() => collectOptions(children), [children]);
  const controlled = value !== undefined;
  const [inner, setInner] = useState(() => String(defaultValue ?? ''));
  const current = controlled ? String(value ?? '') : inner;
  const hiddenRef = useRef<HTMLInputElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const setHidden = useCallback(
    (el: HTMLInputElement | null) => {
      hiddenRef.current = el;
      bindHiddenInput(el, setInner, () => triggerRef.current?.focus());
      if (typeof ref === 'function') ref(el as unknown as HTMLSelectElement);
      else if (ref) ref.current = el as unknown as HTMLSelectElement;
    },
    [ref],
  );

  const commit = (raw: string) => {
    const next = raw === EMPTY ? '' : raw;
    const el = hiddenRef.current;
    if (el) el.value = next;
    else setInner(next);
    const target = el ?? ({ name, value: next } as HTMLInputElement);
    onChange?.({ target, currentTarget: target, type: 'change' } as unknown as ChangeEvent<
      HTMLSelectElement,
      HTMLSelectElement
    >);
  };

  const selected = options.find((o) => o.value === current);
  const emptyOption = options.find((o) => o.value === '');
  const radixValue = selected ? (selected.value === '' ? EMPTY : selected.value) : '';

  return (
    <>
      <S.Root
        value={radixValue}
        onValueChange={commit}
        disabled={disabled}
        onOpenChange={(open) => {
          if (!open && hiddenRef.current)
            onBlur?.({
              target: hiddenRef.current,
              type: 'blur',
            } as unknown as FocusEvent<HTMLSelectElement>);
        }}
      >
        <S.Trigger
          ref={triggerRef}
          id={id}
          title={title}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={ariaDescribedBy}
          aria-invalid={ariaInvalid}
          className={cn(
            'group inline-flex w-full min-w-0 items-center justify-between gap-2 text-left text-text transition-colors focus:outline-none disabled:cursor-not-allowed data-[placeholder]:text-subtle',
            variant === 'field'
              ? 'h-12 rounded-2xl border border-line bg-surface pr-3.5 pl-4 text-[15px] hover:border-subtle/50 focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/10 disabled:bg-muted-2 disabled:text-subtle aria-[invalid=true]:border-coral data-[state=open]:border-ink data-[state=open]:ring-2 data-[state=open]:ring-ink/10'
              : 'h-9 w-auto rounded-full bg-muted pr-2.5 pl-3.5 text-sm hover:bg-line focus-visible:ring-2 focus-visible:ring-ink',
            className,
          )}
        >
          <span className="min-w-0 flex-1 truncate">
            <S.Value placeholder={emptyOption?.label ?? 'Select…'}>{selected?.label}</S.Value>
          </span>
          <S.Icon asChild>
            <ChevronDown
              className="h-4 w-4 shrink-0 text-subtle transition-transform duration-200 group-data-[state=open]:rotate-180"
              aria-hidden
            />
          </S.Icon>
        </S.Trigger>
        <S.Portal>
          <S.Content
            position="popper"
            sideOffset={6}
            collisionPadding={12}
            className={cn(
              'pop-anim z-[60] max-h-[min(22rem,var(--radix-select-content-available-height))] min-w-[max(var(--radix-select-trigger-width),10rem)] overflow-hidden rounded-2xl border border-line bg-surface shadow-pop',
              contentClassName,
            )}
          >
            <S.ScrollUpButton className="flex h-6 items-center justify-center text-subtle">
              <ChevronUp className="h-4 w-4" aria-hidden />
            </S.ScrollUpButton>
            <S.Viewport className="p-1.5">
              {options.map((o) => (
                <S.Item
                  key={o.value || EMPTY}
                  value={o.value === '' ? EMPTY : o.value}
                  textValue={o.text}
                  disabled={o.disabled}
                  className={cn(
                    'relative flex cursor-pointer items-center rounded-xl py-2.5 pr-9 pl-3 text-sm outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 data-[highlighted]:bg-muted data-[state=checked]:font-medium',
                    o.value === '' && 'text-subtle-2',
                  )}
                >
                  <S.ItemText>{o.label}</S.ItemText>
                  <S.ItemIndicator className="absolute right-3 inline-flex items-center">
                    <Check className="h-4 w-4" aria-hidden />
                  </S.ItemIndicator>
                </S.Item>
              ))}
            </S.Viewport>
            <S.ScrollDownButton className="flex h-6 items-center justify-center text-subtle">
              <ChevronDown className="h-4 w-4" aria-hidden />
            </S.ScrollDownButton>
          </S.Content>
        </S.Portal>
      </S.Root>
      {/* Holds the value for react-hook-form's register() (its ref reads and writes `.value`). */}
      <input type="hidden" ref={setHidden} name={name} defaultValue={current} />
    </>
  );
});
