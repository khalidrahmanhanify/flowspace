import { cn } from '@/lib/utils';

/** FlowSpace mark: three staggered "flow lines" in a rounded dark tile. Original artwork. */
export function LogoMark({ size = 44, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      className={className}
      aria-hidden
      focusable="false"
    >
      <circle cx="22" cy="22" r="22" fill="#0B1512" />
      <path
        d="M11 16.5c5-4 10-4 15 0s8.5 3.8 10.5-.4M8.5 23.5c5-4 10.5-4 15.5 0s9.5 4 12.5 0M12 30.5c3.8-3 7.6-3 11.4 0"
        fill="none"
        stroke="#D9F83F"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LogoPill({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex h-14 items-center gap-2.5 rounded-full bg-lime pr-6 pl-1.5 text-ink',
        compact && 'h-12 pr-4',
        className,
      )}
    >
      <LogoMark size={compact ? 38 : 44} />
      <span className={cn('text-[22px] font-medium tracking-tight', compact && 'text-lg')}>
        FlowSpace
      </span>
    </span>
  );
}
