import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, Trash2 } from 'lucide-react'
import { z } from 'zod'
import { adminGet, adminPost, AdminApiError } from './admin-api'
import { useOrganizationSession } from '@/features/auth/useOrganizationSession'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Input, Label, Select, Textarea, FieldError } from '@/components/ui/Field'
import { EmptyState } from '@/components/ui/States'
import { StatusBadge } from '@/components/ui/StatusBadge'

const extractionResponseSchema = z.object({
  sessionId: z.string(),
  source: z.enum(['ilmu', 'fallback']),
  model: z.string().nullable(),
  notice: z.string().nullable(),
  lines: z.array(
    z.object({
      customerAlias: z.string(),
      rawMessage: z.string(),
      matchedProductId: z.string().optional(),
      productName: z.string().optional(),
      matchedVariantId: z.string().optional(),
      quantity: z.number().optional(),
      customization: z.string().optional(),
      confidence: z.enum(['high', 'medium', 'low']),
      flags: z.array(z.enum(['possible_duplicate', 'ambiguous', 'repeated_numbering', 'amendment'])),
    }),
  ),
})
type ExtractionLine = z.infer<typeof extractionResponseSchema>['lines'][number]

interface EditableRow extends ExtractionLine {
  rowKey: string
  approved: boolean
  editedQuantity: number | null
  editedProductName: string
  editedVariantName: string
  editedCustomization: string
}

const FLAG_LABELS: Record<string, string> = {
  possible_duplicate: 'Possible duplicate',
  ambiguous: 'Ambiguous',
  repeated_numbering: 'Repeated number',
  amendment: 'Amendment',
}

const STAGES = ['Input', 'Extraction', 'Review', 'Import', 'Results'] as const

function StageIndicator({ current }: { current: number }) {
  return (
    <ol className="mb-6 flex flex-wrap items-center gap-y-2" aria-label="Intelligence workflow stages">
      {STAGES.map((stage, index) => (
        <li key={stage} className="flex items-center">
          {index > 0 && <span className="mx-2 h-px w-4 bg-slate-300 sm:w-8" aria-hidden />}
          <span
            className={`flex items-center gap-1.5 text-xs font-medium ${
              index === current ? 'text-brand-800' : index < current ? 'text-brand-600/70' : 'text-slate-400'
            }`}
            aria-current={index === current ? 'step' : undefined}
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] ${
                index <= current ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 text-slate-400'
              }`}
              aria-hidden
            >
              {index + 1}
            </span>
            {stage}
          </span>
        </li>
      ))}
    </ol>
  )
}

const SAMPLE_MESSAGES = `1. Aisyah - nasi lemak 2 extra sambal

2. Wei Ming - chicken rice 1

2. Fatihah - nasi lemak 3

Wei Ming: change mine to 2 ya

3. Hafiz - choc drink 2 kurang ais

4. Nadia - same as Fatihah but 1 only

5. Daniel - fried noodles 4

6. Mei Ling - kuih raya box premium 1, will pay by transfer, ref MYBANK-8812

7. Arjun - usb-c cable 2m x2

8. Sofia - batik pouch large 2, gift wrap please, collect at booth 3 saturday

9. Unknown item order - roti canai 5

10. Zulhilmi - gala ticket VIP 2

11. Priya - highlighter set 3 & sticky notes bundle 1

12. Adam - brownie box 2, paid online receipt #BN-2231, pickup friday 1pm`

export function AdminIntelligencePage() {
  const [stage, setStage] = useState(0)
  const { activeOrganization } = useOrganizationSession()
  const organizationId = activeOrganization?.organizationId
  const [campaigns, setCampaigns] = useState<Array<{ id: string; title: string }>>([])
  const [campaignId, setCampaignId] = useState('')
  const [messages, setMessages] = useState('')
  const [extracting, setExtracting] = useState(false)
  const [session, setSession] = useState<{ sessionId: string; source: 'ilmu' | 'fallback'; model: string | null; notice: string | null } | null>(null)
  const [rows, setRows] = useState<EditableRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<string | null>(null)
  const [credentialFor, setCredentialFor] = useState<{ alias: string; reference: string; credential: string } | null>(null)
  const [importSummary, setImportSummary] = useState<{ imported: number; failed: number } | null>(null)

  useEffect(() => {
    if (!organizationId) return
    adminGet<{ campaigns: Array<{ id: string; title: string; productCount: number }> }>(
      '/admin/catalog?organizationId=' + organizationId,
      z.object({ campaigns: z.array(z.object({ id: z.string(), title: z.string(), productCount: z.number() }).passthrough()) }),
    )
      .then((data) => {
        setCampaigns(data.campaigns)
        if (data.campaigns.length > 0 && !campaignId) setCampaignId(data.campaigns[0]!.id)
      })
      .catch(() => undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId])

  const extract = useCallback(async () => {
    if (!organizationId || !campaignId || !messages.trim()) return
    setExtracting(true)
    setError(null)
    setImportResult(null)
    setCredentialFor(null)
    setStage(1) // Extraction
    try {
      const result = await adminPost<z.infer<typeof extractionResponseSchema>>(
        '/intelligence',
        { organizationId, campaignId, messages: messages.trim() },
        extractionResponseSchema,
      )
      setSession({ sessionId: result.sessionId, source: result.source, model: result.model, notice: result.notice })
      setStage(2) // Review
      setRows(
        result.lines.map((line, index) => ({
          ...line,
          rowKey: `row-${index}-${Date.now().toString(36)}`,
          approved: line.confidence === 'high' && line.flags.length === 0 && line.quantity !== undefined && line.productName !== undefined,
          editedQuantity: line.quantity ?? null,
          editedProductName: line.productName ?? '',
          editedVariantName: '',
          editedCustomization: line.customization ?? '',
        })),
      )
    } catch (err) {
      setError(err instanceof AdminApiError ? err.message : 'Extraction failed.')
    } finally {
      setExtracting(false)
    }
  }, [organizationId, campaignId, messages])

  const importApproved = async () => {
    if (!organizationId || !session) return
    setImporting(true)
    setError(null)
    setStage(3) // Import
    try {
      const validRows = rows.filter((row) => row.approved && row.editedQuantity !== null && row.editedProductName)
      const importResponseSchema = z.object({
        results: z.array(z.object({ rowKey: z.string(), ok: z.boolean(), reference: z.string().optional(), collectionCredential: z.string().optional(), error: z.string().optional() })),
        imported: z.number(),
        failed: z.number(),
      })
      const result = await adminPost<z.infer<typeof importResponseSchema>>(
        '/intelligence/import',
        {
          organizationId,
          campaignId,
          importSessionId: session.sessionId,
          rows: validRows.map((row) => ({
            rowKey: row.rowKey,
            customerAlias: row.customerAlias,
            productName: row.editedProductName,
            variantName: row.editedVariantName || undefined,
            quantity: row.editedQuantity!,
            customization: row.editedCustomization || undefined,
          })),
        },
        importResponseSchema,
      )
      setStage(4) // Results
      setImportSummary({ imported: result.imported, failed: result.failed })
      const failedRows = result.results.filter((r) => !r.ok)
      setImportResult(
        `Imported ${result.imported}, failed ${result.failed}.` +
          (failedRows.length > 0 ? ` Errors: ${failedRows.map((f) => f.error).join('; ')}` : ''),
      )
      // Show credentials for successfully imported orders (delivered once).
      const firstSuccess = result.results.find((r) => r.ok && r.collectionCredential)
      if (firstSuccess) {
        const row = validRows.find((r) => r.rowKey === firstSuccess.rowKey)
        setCredentialFor({
          alias: row?.customerAlias ?? '',
          reference: firstSuccess.reference ?? '',
          credential: firstSuccess.collectionCredential ?? '',
        })
      }
      // Remove successfully imported rows from the table.
      const okKeys = new Set(result.results.filter((r) => r.ok).map((r) => r.rowKey))
      setRows((current) => current.filter((row) => !okKeys.has(row.rowKey)))
    } catch (err) {
      setError(err instanceof AdminApiError ? err.message : 'Import failed.')
    } finally {
      setImporting(false)
    }
  }

  if (!organizationId) return <EmptyState title="No organization selected" />

  return (
    <div>
      <PageHeader
        title="Order Intelligence"
        description="Migrate WhatsApp orders into the system. Extraction suggests — you approve before anything is imported."
      />
      <StageIndicator current={stage} />

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-card">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="intel-campaign">Campaign *</Label>
            <Select id="intel-campaign" value={campaignId} onChange={(e) => setCampaignId(e.target.value)}>
              <option value="">Choose…</option>
              {campaigns.map((campaign) => (
                <option key={campaign.id} value={campaign.id}>{campaign.title}</option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="intel-messages">WhatsApp order messages (anonymized text only)</Label>
            <Textarea
              id="intel-messages"
              value={messages}
              onChange={(e) => setMessages(e.target.value)}
              maxLength={20000}
              placeholder={'1. Aisyah - nasi lemak 2 extra sambal\n2. Wei Ming - choc drink 2 kurang ais\nCustomer B: change mine to 2 ya'}
              className="min-h-[140px] font-mono text-xs"
            />
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <p className="text-xs text-slate-400">
            Phone numbers and emails are stripped server-side before any external call. Never paste
            passwords, bank details or student IDs.
          </p>
          <div className="flex items-center gap-2">
          {stage === 0 && (
            <Button variant="outline" size="sm" onClick={() => setMessages(SAMPLE_MESSAGES)}>
              Use sample WhatsApp text
            </Button>
          )}
          <Button onClick={extract} loading={extracting} disabled={!campaignId || !messages.trim()}>
            <Sparkles className="h-4 w-4" aria-hidden />
            Extract orders
          </Button>
          </div>
        </div>
        <FieldError>{error}</FieldError>
      </section>

      {session && stage >= 1 && stage <= 2 && (
        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <StatusBadge tone={session.source === 'ilmu' ? 'success' : 'warning'} className="mr-2">
            {session.source === 'ilmu' ? `ILMU AI (${session.model})` : 'Local rule-based parser'}
          </StatusBadge>
          {session.notice ?? `${rows.length} line(s) extracted for review.`}
        </div>
      )}

      {stage === 4 && importSummary && (
        <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-semibold">Import complete — {importSummary.imported} order(s) created, {importSummary.failed} failed.</p>
          <p className="mt-1 text-xs">
            Imported orders now appear in Orders, Fulfillment, Inventory, Payments and Analytics.
            Collection credentials were shown once during import — deliver them to customers manually.
          </p>
          <div className="mt-2 flex gap-2">
            <Link to="/admin/orders" className="text-xs font-medium text-brand-700 hover:text-brand-800">View orders →</Link>
            <button type="button" onClick={() => { setStage(0); setSession(null); setRows([]); setImportResult(null); setImportSummary(null); setMessages('') }} className="text-xs font-medium text-slate-600 hover:text-slate-800">
              Start another extraction
            </button>
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <section className="mt-6 rounded-lg border border-slate-200 bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-slate-100 p-5">
            <h2 className="text-sm font-semibold text-slate-900">Review &amp; approve ({rows.filter((r) => r.approved).length}/{rows.length} approved)</h2>
            <Button size="sm" onClick={importApproved} loading={importing} disabled={rows.filter((r) => r.approved).length === 0}>
              Import approved ({rows.filter((r) => r.approved).length})
            </Button>
          </div>
          {importResult && <p className="border-b border-slate-100 bg-slate-50 p-3 text-sm text-slate-700">{importResult}</p>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  {['Use', 'Customer', 'Product', 'Variant', 'Qty', 'Customization', 'Flags', ''].map((header) => (
                    <th key={header} scope="col" className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.rowKey} className={`border-b border-slate-50 last:border-0 ${row.approved ? '' : 'opacity-70'}`}>
                    <td className="px-4 py-2">
                      <input
                        type="checkbox"
                        checked={row.approved}
                        aria-label={`Approve ${row.customerAlias}`}
                        onChange={(event) =>
                          setRows((current) => current.map((r) => (r.rowKey === row.rowKey ? { ...r, approved: event.target.checked } : r)))
                        }
                        className="h-4 w-4 rounded border-slate-300"
                      />
                    </td>
                    <td className="px-4 py-2 font-medium text-slate-800">{row.customerAlias}</td>
                    <td className="px-4 py-2">
                      <Input
                        value={row.editedProductName}
                        onChange={(event) =>
                          setRows((current) => current.map((r) => (r.rowKey === row.rowKey ? { ...r, editedProductName: event.target.value } : r)))
                        }
                        aria-label={`Product for ${row.customerAlias}`}
                        className="h-8 w-40"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <Input
                        value={row.editedVariantName}
                        placeholder="—"
                        onChange={(event) =>
                          setRows((current) => current.map((r) => (r.rowKey === row.rowKey ? { ...r, editedVariantName: event.target.value } : r)))
                        }
                        aria-label={`Variant for ${row.customerAlias}`}
                        className="h-8 w-24"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <Input
                        type="number"
                        min={1}
                        max={99}
                        value={row.editedQuantity ?? ''}
                        onChange={(event) =>
                          setRows((current) => current.map((r) => (r.rowKey === row.rowKey ? { ...r, editedQuantity: Number(event.target.value) || null } : r)))
                        }
                        aria-label={`Quantity for ${row.customerAlias}`}
                        className="h-8 w-16"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <Input
                        value={row.editedCustomization}
                        onChange={(event) =>
                          setRows((current) => current.map((r) => (r.rowKey === row.rowKey ? { ...r, editedCustomization: event.target.value } : r)))
                        }
                        aria-label={`Customization for ${row.customerAlias}`}
                        className="h-8 w-44"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex flex-wrap gap-1">
                        {row.flags.map((flag) => (
                          <StatusBadge key={flag} tone={flag === 'amendment' ? 'info' : 'warning'}>
                            {FLAG_LABELS[flag] ?? flag}
                          </StatusBadge>
                        ))}
                        <StatusBadge tone={row.confidence === 'high' ? 'success' : row.confidence === 'medium' ? 'info' : 'danger'}>
                          {row.confidence}
                        </StatusBadge>
                      </div>
                    </td>
                    <td className="px-4 py-2 text-right">
                      <button
                        type="button"
                        aria-label={`Remove ${row.customerAlias}`}
                        onClick={() => setRows((current) => current.filter((r) => r.rowKey !== row.rowKey))}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-slate-100 p-3 text-xs text-slate-400">
            Prices are always taken from the live campaign catalogue at import — AI output never sets prices.
            Ambiguous rows start unapproved; nothing imports without explicit approval.
          </p>
        </section>
      )}

      <Dialog
        open={Boolean(credentialFor)}
        onClose={() => setCredentialFor(null)}
        title="Import successful"
        description={credentialFor ? `Collection credential for ${credentialFor.alias} (${credentialFor.reference})` : undefined}
        footer={<Button onClick={() => setCredentialFor(null)}>Done</Button>}
      >
        {credentialFor && (
          <div className="rounded-md border border-brand-200 bg-brand-50 p-4">
            <p className="font-mono text-lg tracking-widest text-brand-900">{credentialFor.credential}</p>
            <p className="mt-1 text-xs text-brand-800/80">
              Deliver this code to the customer manually (e.g. via WhatsApp). It is shown once —
              later recovery requires the order's tracking token.
            </p>
          </div>
        )}
      </Dialog>
    </div>
  )
}
