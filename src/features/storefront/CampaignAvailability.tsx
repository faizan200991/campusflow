import type { PublicCampaign } from '@shared/schemas/api'
import { StatusBadge } from '@/components/ui/StatusBadge'

export function campaignAvailability(campaign: PublicCampaign, now = Date.now()): {
  state: 'open' | 'upcoming' | 'closed'
  label: string
} {
  if (campaign.startsAt && now < campaign.startsAt) {
    return { state: 'upcoming', label: 'Opening soon' }
  }
  if (campaign.endsAt && now > campaign.endsAt) {
    return { state: 'closed', label: 'Closed' }
  }
  return { state: 'open', label: 'Open' }
}

export function CampaignAvailability({ campaign }: { campaign: PublicCampaign }) {
  const { state, label } = campaignAvailability(campaign)
  return (
    <StatusBadge
      tone={state === 'open' ? 'success' : state === 'upcoming' ? 'info' : 'neutral'}
      className="shrink-0"
    >
      {label}
    </StatusBadge>
  )
}
