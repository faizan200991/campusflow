import { cn } from '@/utils/cn'

export function Logo({ variant = 'light', className }: { variant?: 'light' | 'dark'; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span
        aria-hidden
        className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-600 text-sm font-bold text-white"
      >
        CF
      </span>
      <span
        className={cn(
          'text-sm font-semibold tracking-tight',
          variant === 'dark' ? 'text-white' : 'text-slate-900',
        )}
      >
        CampusFlow
      </span>
    </span>
  )
}
