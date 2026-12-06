import { useEffect, useState } from 'react'
import { formatRM } from '@shared/utils/money'
import { Link } from 'react-router-dom'
import type { PublicCampaign } from '@shared/schemas/api'
import { CampaignAvailability } from './CampaignAvailability'

function malaysiaDeadline(endsAt: number | null): string | null {
  if (!endsAt) return null
  return new Intl.DateTimeFormat('en-MY', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kuala_Lumpur',
  }).format(new Date(endsAt))
}

export function CampaignCard({ campaign }: { campaign: PublicCampaign }) {
  const [deadline, setDeadline] = useState<string | null>(null)
  useEffect(() => {
    setDeadline(malaysiaDeadline(campaign.endsAt))
  }, [campaign.endsAt])

  return (
    <Link
      to={`/shop/${campaign.organizationSlug}/${campaign.slug}`}
      className="group flex flex-col rounded-lg border border-slate-200 bg-white shadow-card transition-shadow hover:shadow-card-hover"
    >
      {campaign.imageUrl ? (
        <img
          src={campaign.imageUrl}
          alt={`${campaign.title} campaign image`}
          className="h-32 w-full rounded-t-lg object-cover"
          loading="lazy"
        />
      ) : (
        <div className="flex h-24 items-center justify-center rounded-t-lg bg-gradient-to-br from-brand-50 to-slate-100">
          <span className="text-2xl font-bold text-brand-700/60">{campaign.organizationName.charAt(0)}</span>
        </div>
      )}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-snug text-slate-900 group-hover:text-brand-800">
            {campaign.title}
          </h3>
          <CampaignAvailability campaign={campaign} />
        </div>
        <p className="text-sm text-slate-600">{campaign.organizationName}</p>
        {campaign.university && <p className="text-xs text-slate-500">{campaign.university}</p>}
        <div className="mt-auto flex items-center justify-between pt-2 text-xs text-slate-500">
          {campaign.startingPriceSen !== null && (
            <span className="font-medium text-slate-700">from {formatRM(campaign.startingPriceSen)}</span>
          )}
          {deadline && <span>closes {deadline}</span>}
        </div>
      </div>
    </Link>
  )
}
