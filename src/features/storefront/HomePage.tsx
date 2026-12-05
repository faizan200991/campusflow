import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, PackageSearch, LogIn, ScanLine } from 'lucide-react'
import { fetchCampaigns } from './storefront-api'
import { CampaignCard } from './CampaignCard'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { LoadingState } from '@/components/ui/Loading'
import { EmptyState, ErrorState } from '@/components/ui/States'
import type { PublicCampaign } from '@shared/schemas/api'

export function HomePage() {
  const [campaigns, setCampaigns] = useState<PublicCampaign[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const load = (value?: string) => {
    setLoading(true)
    setError(null)
    fetchCampaigns({ search: value, limit: 8 })
      .then((results) => setCampaigns(results))
      .catch((err: Error) => setError(err.message || 'Unable to load campaigns. Please try again.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <div className="space-y-8">
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-card">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Order from campus campaigns — without the WhatsApp chaos
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          CampusFlow is the ordering platform for university clubs and student businesses.
          Browse a campaign, pick your items, and check out as a guest — no account needed.
        </p>
        <form
          className="mt-4 flex max-w-xl gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            load(search)
          }}
        >
          <Input
            type="search"
            placeholder="Search campaigns or organizations…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search campaigns"
          />
          <Button type="submit" aria-label="Search">
            <Search className="h-4 w-4" aria-hidden />
            Search
          </Button>
        </form>
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <Link to="/campaigns" className="font-medium text-brand-700 hover:text-brand-800">
            Browse all campaigns
          </Link>
          <Link
            to="/order/track"
            className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-800"
          >
            <ScanLine className="h-4 w-4" aria-hidden />
            Track an order
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-800"
          >
            <LogIn className="h-4 w-4" aria-hidden />
            Club admin sign in
          </Link>
          <Link
            to="/demo"
            className="inline-flex items-center gap-1 font-medium text-brand-700 hover:text-brand-800"
          >
            Try the interactive demo
          </Link>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-slate-900">Active campaigns</h2>
        {loading ? (
          <LoadingState label="Loading campaigns…" />
        ) : error ? (
          <ErrorState message={error} onRetry={() => load(search)} />
        ) : campaigns.length === 0 ? (
          <EmptyState
            title="No campaigns right now"
            message="When a club publishes a campaign, it will appear here. Check back soon."
            action={
              <Button variant="outline" size="sm" onClick={() => load(search)}>
                <PackageSearch className="h-4 w-4" aria-hidden />
                Refresh
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {campaigns.map((campaign) => (
              <CampaignCard key={campaign.campaignId} campaign={campaign} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
