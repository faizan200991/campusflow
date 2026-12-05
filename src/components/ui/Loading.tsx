import { Loader2 } from 'lucide-react'

export function LoadingSpinner({ className }: { className?: string }) {
  return <Loader2 className={`h-5 w-5 animate-spin text-slate-400 ${className ?? ''}`} aria-hidden />
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500">
      <LoadingSpinner />
      <span>{label}</span>
    </div>
  )
}

/** Full-page loading used by route-level suspense boundaries. */
export function PageLoading() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <LoadingState />
    </div>
  )
}
