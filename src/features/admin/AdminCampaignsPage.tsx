import { useCallback, useEffect, useState } from 'react'
import { ExternalLink, Link2, Plus, Search } from 'lucide-react'
import QRCode from 'qrcode'
import { z } from 'zod'
import { adminGet, adminPost, AdminApiError } from './admin-api'
import { adminCampaignShape, type AdminCampaign } from './admin-schemas'
import { useOrganizationSession } from '@/features/auth/useOrganizationSession'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Input, Label, Select, FieldError } from '@/components/ui/Field'
import { LoadingState } from '@/components/ui/Loading'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { StatusBadge } from '@/components/ui/StatusBadge'

interface CampaignForm {
  title: string
  slug: string
  description: string
  category: string
  endsAt: string // datetime-local, interpreted in the user's timezone (MY)
  collectionInfo: string
}

const EMPTY_FORM: CampaignForm = { title: '', slug: '', description: '', category: '', endsAt: '', collectionInfo: '' }

function toLocalInput(value: number | null): string {
  if (!value) return ''
  const d = new Date(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const campaignsResponseSchema = z.object({
  campaigns: z.array(adminCampaignShape.extend({ productCount: z.number().int() })),
})

export function AdminCampaignsPage() {
  const { activeOrganization } = useOrganizationSession()
  const organizationId = activeOrganization?.organizationId
  const [campaigns, setCampaigns] = useState<(AdminCampaign & { productCount: number })[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState<CampaignForm>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [shareTarget, setShareTarget] = useState<(AdminCampaign & { productCount: number }) | null>(null)
  const [shareQr, setShareQr] = useState<string | null>(null)
  const [editTarget, setEditTarget] = useState<(AdminCampaign & { productCount: number }) | null>(null)
  const [editForm, setEditForm] = useState({ title: '', description: '', category: '', endsAt: '', collectionInfo: '' })
  const [editError, setEditError] = useState<string | null>(null)
  const [editSaving, setEditSaving] = useState(false)

  const load = useCallback(() => {
    if (!organizationId) return
    setLoading(true)
    setError(null)
    adminGet<{ campaigns: (AdminCampaign & { productCount: number })[] }>(
      `/admin/catalog?organizationId=${organizationId}`,
      campaignsResponseSchema,
    )
      .then((data) => setCampaigns(data.campaigns))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }, [organizationId])

  useEffect(() => {
    load()
  }, [load])

  const filtered = campaigns.filter((campaign) => {
    if (statusFilter && campaign.status !== statusFilter) return false
    if (search && !`${campaign.title} ${campaign.slug}`.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const publicUrl = (campaign: AdminCampaign) =>
    `${window.location.origin}/shop/${activeOrganization?.organizationSlug ?? ''}/${campaign.slug}`

  const openShare = (campaign: AdminCampaign & { productCount: number }) => {
    setShareTarget(campaign)
    QRCode.toDataURL(publicUrl(campaign), { width: 320, margin: 2 })
      .then(setShareQr)
      .catch(() => setShareQr(null))
  }

  const handleCreate = async () => {
    setFormError(null)
    if (!organizationId) return
    if (!form.title.trim() || !form.slug.trim()) {
      setFormError('Title and slug are required.')
      return
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug)) {
      setFormError('Slug must be lowercase letters, numbers and hyphens.')
      return
    }
    setSubmitting(true)
    try {
      await adminPost('/campaigns', {
        organizationId,
        title: form.title.trim(),
        slug: form.slug.trim(),
        description: form.description.trim() || undefined,
        category: form.category.trim() || undefined,
        collectionInfo: form.collectionInfo.trim() || undefined,
        ...(form.endsAt ? { endsAt: new Date(form.endsAt).getTime() } : {}),
      }, z.object({ campaignId: z.string() }))
      setCreateOpen(false)
      setForm(EMPTY_FORM)
      load()
    } catch (err) {
      setFormError(err instanceof AdminApiError ? err.message : 'Create failed.')
    } finally {
      setSubmitting(false)
    }
  }

  const openEdit = (campaign: AdminCampaign & { productCount: number }) => {
    setEditTarget(campaign)
    setEditForm({
      title: campaign.title,
      description: campaign.description ?? '',
      category: campaign.category ?? '',
      endsAt: campaign.endsAt ? toLocalInput(campaign.endsAt) : '',
      collectionInfo: campaign.collectionInfo ?? '',
    })
    setEditError(null)
  }

  const handleEditSave = async () => {
    if (!organizationId || !editTarget) return
    setEditError(null)
    setEditSaving(true)
    try {
      await adminPost('/admin/edit', {
        intent: 'campaign',
        organizationId,
        campaignId: editTarget.id,
        title: editForm.title.trim(),
        description: editForm.description.trim(),
        category: editForm.category.trim(),
        collectionInfo: editForm.collectionInfo.trim(),
        ...(editForm.endsAt ? { endsAt: new Date(editForm.endsAt).getTime() } : { endsAt: null }),
      }, z.object({ updated: z.boolean() }))
      setEditTarget(null)
      load()
    } catch (err) {
      setEditError(err instanceof AdminApiError ? err.message : 'Save failed.')
    } finally {
      setEditSaving(false)
    }
  }

  const handleAction = async (campaign: AdminCampaign, action: 'publish' | 'close') => {
    if (!organizationId) return
    setError(null)
    try {
      await adminPost('/campaigns', { intent: 'action', organizationId, campaignId: campaign.id, action }, z.object({ campaignId: z.string() }))
      load()
    } catch (err) {
      setError(err instanceof AdminApiError ? err.message : `${action} failed.`)
    }
  }

  if (!organizationId) return <EmptyState title="No organization selected" />
  if (loading && campaigns.length === 0) return <LoadingState label="Loading campaigns…" />

  return (
    <div>
      <PageHeader
        title="Campaigns"
        description="Create, publish and share your ordering campaigns."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden />
            New campaign
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
          <Input
            type="search"
            placeholder="Search campaigns…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-64 pl-8"
            aria-label="Search campaigns"
          />
        </div>
        <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="w-40" aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="closed">Closed</option>
        </Select>
      </div>

      {error && <div className="mb-4"><ErrorState message={error} onRetry={load} /></div>}

      {filtered.length === 0 ? (
        <EmptyState
          title="No campaigns"
          message="Create your first campaign to start taking orders."
          action={<Button size="sm" onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" aria-hidden />New campaign</Button>}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-card">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Campaign</th>
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Status</th>
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Products</th>
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Deadline</th>
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((campaign) => (
                <tr key={campaign.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{campaign.title}</p>
                    <p className="text-xs text-slate-500">/{campaign.slug}{campaign.category ? ` · ${campaign.category}` : ''}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={campaign.status === 'published' ? 'success' : campaign.status === 'closed' ? 'neutral' : 'info'}>
                      {campaign.status}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{campaign.productCount}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {campaign.endsAt
                      ? new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(campaign.endsAt))
                      : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {campaign.status === 'draft' && (
                        <Button size="sm" variant="outline" onClick={() => handleAction(campaign, 'publish')} disabled={campaign.productCount === 0}>
                          Publish
                        </Button>
                      )}
                      {campaign.status === 'published' && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => openEdit(campaign)}>Edit</Button>
                          <Button size="sm" variant="outline" onClick={() => openShare(campaign)}>
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                            Share
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleAction(campaign, 'close')}>Close</Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New campaign"
        description="Campaigns start as drafts. Publish once products are added."
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} loading={submitting}>Create</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div>
            <Label htmlFor="camp-title">Title *</Label>
            <Input id="camp-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={160} />
          </div>
          <div>
            <Label htmlFor="camp-slug">URL slug *</Label>
            <Input id="camp-slug" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} placeholder="ramadan-bake-sale" />
          </div>
          <div>
            <Label htmlFor="camp-desc">Description</Label>
            <Input id="camp-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={2000} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="camp-category">Category</Label>
              <Input id="camp-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Food" />
            </div>
            <div>
              <Label htmlFor="camp-deadline">Order deadline</Label>
              <Input id="camp-deadline" type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
            </div>
          </div>
          <div>
            <Label htmlFor="camp-collection">Collection info</Label>
            <Input id="camp-collection" value={form.collectionInfo} onChange={(e) => setForm({ ...form, collectionInfo: e.target.value })} placeholder="Block C lobby, 12–3pm" />
          </div>
          <FieldError>{formError}</FieldError>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit campaign"
        description="Changes appear on the public storefront immediately. Historical orders keep their original details."
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button onClick={handleEditSave} loading={editSaving}>Save changes</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div>
            <Label htmlFor="edit-title">Title</Label>
            <Input id="edit-title" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} maxLength={160} />
          </div>
          <div>
            <Label htmlFor="edit-desc">Description</Label>
            <Input id="edit-desc" value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} maxLength={2000} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="edit-category">Category</Label>
              <Input id="edit-category" value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="edit-deadline">Order deadline</Label>
              <Input id="edit-deadline" type="datetime-local" value={editForm.endsAt} onChange={(e) => setEditForm({ ...editForm, endsAt: e.target.value })} />
            </div>
          </div>
          <div>
            <Label htmlFor="edit-collection">Collection info</Label>
            <Input id="edit-collection" value={editForm.collectionInfo} onChange={(e) => setEditForm({ ...editForm, collectionInfo: e.target.value })} />
          </div>
          <FieldError>{editError}</FieldError>
        </div>
      </Dialog>

      <Dialog open={Boolean(shareTarget)} onClose={() => setShareTarget(null)} title="Share campaign" description={shareTarget?.title}>
        {shareTarget && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 p-2 text-sm">
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-slate-700">{publicUrl(shareTarget)}</span>
              <Button
                size="sm"
                variant="outline"
                aria-label="Copy public link"
                onClick={async () => {
                  await navigator.clipboard.writeText(publicUrl(shareTarget))
                }}
              >
                <Link2 className="h-4 w-4" aria-hidden />
              </Button>
            </div>
            {shareQr && (
              <div className="flex justify-center">
                <img src={shareQr} alt={`QR code for ${shareTarget.title}`} className="h-40 w-40 rounded-md border border-slate-200" />
              </div>
            )}
            <Button
              className="w-full"
              onClick={() => {
                const text = encodeURIComponent(
                  `${shareTarget.title} is now open for orders!${shareTarget.collectionInfo ? ` Collection: ${shareTarget.collectionInfo}.` : ''} Order here: ${publicUrl(shareTarget)}`,
                )
                window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener')
              }}
            >
              Share via WhatsApp
            </Button>
            <p className="text-xs text-slate-400">
              Opens WhatsApp with a pre-filled message — nothing is sent automatically.
            </p>
          </div>
        )}
      </Dialog>
    </div>
  )
}
