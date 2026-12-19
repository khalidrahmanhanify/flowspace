const BOUND = Symbol('flowspace-bound');
const valueDescriptor =
  typeof HTMLInputElement !== 'undefined'
    ? Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
    : undefined;

/**
 * Custom controls (dropdowns, date pickers) keep their value in a hidden `<input>` so they work
 * with react-hook-form's `register()`, which writes defaults/resets straight to `ref.value` and
 * focuses `ref` on validation errors. This mirrors those writes into React state and sends focus
 * to the visible control.
 */
export function bindHiddenInput(
  el: HTMLInputElement | null,
  onSet: (value: string) => void,
  focus: () => void,
) {
  if (!el || !valueDescriptor) return;
  const tagged = el as HTMLInputElement & { [BOUND]?: boolean };
  if (tagged[BOUND]) return;
  tagged[BOUND] = true;
  Object.defineProperty(el, 'value', {
    configurable: true,
    get() {
      return valueDescriptor.get!.call(el);
    },
    set(v: unknown) {
      const next = v == null ? '' : String(v);
      valueDescriptor.set!.call(el, next);
      onSet(next);
    },
  });
  el.focus = focus;
}
