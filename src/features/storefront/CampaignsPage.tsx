import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { fetchCampaigns } from './storefront-api'
import { CampaignCard } from './CampaignCard'
import { campaignAvailability } from './CampaignAvailability'
import { Button } from '@/components/ui/Button'
import { Input, Label } from '@/components/ui/Field'
import { Select } from '@/components/ui/Field'
import { LoadingState } from '@/components/ui/Loading'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { PageHeader } from '@/components/shared/PageHeader'
import type { PublicCampaign } from '@shared/schemas/api'

type SortKey = 'closing' | 'recent'

export function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<PublicCampaign[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState<{ university?: string; category?: string }>({})
  const [sort, setSort] = useState<SortKey>('closing')
  const [showClosed, setShowClosed] = useState(false)

  const load = () => {
    setLoading(true)
    setError(null)
    fetchCampaigns({ search, limit: 50 })
      .then(setCampaigns)
      .catch(() => setError('Unable to load campaigns. Please try again.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const universities = useMemo(
    () => Array.from(new Set(campaigns.map((c) => c.university).filter((u): u is string => Boolean(u)))).sort(),
    [campaigns],
  )
  const categories = useMemo(
    () => Array.from(new Set(campaigns.map((c) => c.category).filter((c): c is string => Boolean(c)))).sort(),
    [campaigns],
  )

  const visible = useMemo(() => {
    let list = [...campaigns]
    if (!showClosed) list = list.filter((c) => campaignAvailability(c).state !== 'closed')
    if (sort === 'recent') list.sort((a, b) => (b.endsAt ?? 0) - (a.endsAt ?? 0))
    else list.sort((a, b) => (a.endsAt ?? Number.MAX_SAFE_INTEGER) - (b.endsAt ?? Number.MAX_SAFE_INTEGER))
    return list
  }, [campaigns, showClosed, sort])

  return (
    <div>
      <PageHeader
        title="Campaigns"
        description="Published campaigns from campus clubs and student businesses."
        actions={
          <Select
            aria-label="Sort campaigns"
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
            className="w-48"
          >
            <option value="closing">Closing soonest</option>
            <option value="recent">Closing latest</option>
          </Select>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <Label htmlFor="campaign-search">Search</Label>
          <Input
            id="campaign-search"
            type="search"
            placeholder="Campaign or organization name…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && load()}
          />
        </div>
        <div>
          <Label htmlFor="university-filter">University</Label>
          <Select
            id="university-filter"
            value={query.university ?? ''}
            onChange={(event) => setQuery((q) => ({ ...q, university: event.target.value || undefined }))}
          >
            <option value="">All universities</option>
            {universities.map((university) => (
              <option key={university} value={university}>{university}</option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="category-filter">Category</Label>
          <Select
            id="category-filter"
            value={query.category ?? ''}
            onChange={(event) => setQuery((q) => ({ ...q, category: event.target.value || undefined }))}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </Select>
        </div>
        <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-4">
          <Button size="sm" onClick={load}>
            <Search className="h-4 w-4" aria-hidden />
            Apply
          </Button>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={showClosed}
              onChange={(event) => setShowClosed(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Show closed campaigns
          </label>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading campaigns…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No campaigns match your filters"
          message="Try a different search, or clear the filters to see everything."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visible.map((campaign) => (
            <CampaignCard key={campaign.campaignId} campaign={campaign} />
          ))}
        </div>
      )}
    </div>
  )
}
