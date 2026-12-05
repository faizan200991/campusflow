import { Fragment } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { routes, type RouteMeta } from '@/app/routes'

function titleForPath(pathname: string): string | null {
  const match = Object.values(routes).find(
    (route: RouteMeta) => route.path === pathname && route.group !== 'system',
  )
  return match?.title ?? null
}

export function Breadcrumbs({ rootLabel = 'Admin' }: { rootLabel?: string }) {
  const location = useLocation()
  const segments = location.pathname.split('/').filter(Boolean)
  const currentTitle = titleForPath(location.pathname)

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm">
      {segments.map((segment, index) => {
        const href = '/' + segments.slice(0, index + 1).join('/')
        const isLast = index === segments.length - 1
        const label = isLast && currentTitle ? currentTitle : capitalize(segment)
        return (
          <Fragment key={href}>
            {index > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden />}
            {isLast ? (
              <span aria-current="page" className="font-medium text-slate-900">
                {label}
              </span>
            ) : (
              <Link to={href} className="text-slate-500 hover:text-slate-800">
                {index === 0 ? rootLabel : label}
              </Link>
            )}
          </Fragment>
        )
      })}
    </nav>
  )
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}
