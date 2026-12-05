import { Link } from 'react-router-dom'
import { ArrowLeft, Hammer } from 'lucide-react'
import type { RouteMeta } from '@/app/routes'

/**
 * Honest development placeholder for a not-yet-implemented route.
 * Never presented as a completed feature.
 */
export function PlaceholderPage({ route }: { route: RouteMeta }) {
  return (
    <section className="mx-auto max-w-2xl py-12 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100">
        <Hammer className="h-6 w-6 text-amber-700" aria-hidden />
      </div>
      <p className="mt-4 inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium uppercase tracking-wide text-amber-800">
        Under construction — Phase 01 placeholder
      </p>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">{route.title}</h1>
      <p className="mt-2 text-sm text-slate-600">
        This route is part of the planned application but its implementation is scheduled for a
        later development phase.
      </p>
      {route.plannedFor !== '—' && (
        <p className="mt-1 text-sm text-slate-500">
          Planned scope: <span className="font-medium text-slate-700">{route.plannedFor}</span>
        </p>
      )}
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:text-brand-800"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Back to home
      </Link>
    </section>
  )
}
