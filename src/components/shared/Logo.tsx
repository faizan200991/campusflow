import { cn } from '@/utils/cn'

export function Logo({ variant = 'light', className }: { variant?: 'light' | 'dark'; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <img
        src="/logo-header.png"
        alt=""
        aria-hidden
        className="h-8 w-8 rounded-md object-contain"
      />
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
