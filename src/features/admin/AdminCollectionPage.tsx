import { useCallback, useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { Camera, CameraOff, ScanLine, Keyboard } from 'lucide-react'
import { adminGet, adminPost, AdminApiError } from './admin-api'
import { useOrganizationSession } from '@/features/auth/useOrganizationSession'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, Label } from '@/components/ui/Field'
import { EmptyState } from '@/components/ui/States'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatRM } from '@shared/utils/money'
import { z } from 'zod'

const previewSchema = z.object({
  orderId: z.string(),
  reference: z.string(),
  customerName: z.string(),
  items: z.array(
    z.object({
      productName: z.string(),
      variantName: z.string(),
      quantity: z.number(),
      customization: z.string().optional(),
    }),
  ),
  paymentStatus: z.string(),
  fulfillmentStatus: z.string(),
  totalSen: z.number(),
})
type Preview = z.infer<typeof previewSchema>

const historySchema = z.object({
  history: z.array(
    z.object({ reference: z.string(), collectedAt: z.number(), collectedBy: z.string() }),
  ),
})

export function AdminCollectionPage() {
  const { activeOrganization } = useOrganizationSession()
  const organizationId = activeOrganization?.organizationId
  const [mode, setMode] = useState<'camera' | 'manual'>('manual')
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [manualCode, setManualCode] = useState('')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [messageTone, setMessageTone] = useState<'success' | 'error'>('success')
  const [history, setHistory] = useState<Array<{ reference: string; collectedAt: number; collectedBy: string }>>([])
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const scannerElementId = 'collection-qr-reader'
  const lastScanned = useRef('')

  const loadHistory = useCallback(() => {
    if (!organizationId) return
    adminGet<z.infer<typeof historySchema>>(`/admin/collection?organizationId=${organizationId}`, historySchema)
      .then((data) => setHistory(data.history))
      .catch(() => setHistory([]))
  }, [organizationId])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  // Camera lifecycle
  useEffect(() => {
    if (mode !== 'camera' || !organizationId) return
    const scanner = new Html5Qrcode(scannerElementId)
    scannerRef.current = scanner
    setCameraError(null)
    scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: 220 },
        (decodedText) => {
          // Debounce: only handle each distinct code once per session.
          if (decodedText === lastScanned.current) return
          lastScanned.current = decodedText
          // A detected QR only fills the code field — collection requires the
          // explicit confirm step.
          setManualCode(decodedText)
          handlePreview(decodedText)
        },
        () => {
          /* per-frame decode failures are normal while scanning */
        },
      )
      .then(() => setCameraActive(true))
      .catch((error: Error) => {
        setCameraError(
          error.message.includes('Permission')
            ? 'Camera access was denied. Enable camera permissions or use manual entry.'
            : 'Camera unavailable (requires HTTPS or localhost). Use manual entry instead.',
        )
      })
    return () => {
      scanner
        .stop()
        .then(() => scanner.clear())
        .catch(() => undefined)
      scannerRef.current = null
      setCameraActive(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, organizationId])

  const handlePreview = async (code: string) => {
    if (!organizationId) return
    setBusy(true)
    setMessage(null)
    try {
      const result = await adminPost<Preview>(
        '/admin/collection',
        { organizationId, intent: 'preview', code },
        previewSchema,
      )
      setPreview(result)
    } catch (err) {
      setPreview(null)
      const messageText = err instanceof AdminApiError ? err.message : 'Lookup failed.'
      setMessage(messageText)
      setMessageTone('error')
    } finally {
      setBusy(false)
    }
  }

  const handleConfirm = async () => {
    if (!organizationId || !preview) return
    setBusy(true)
    try {
      const result = await adminPost<{ reference: string }>(
        '/admin/collection',
        { organizationId, intent: 'confirm', code: manualCode },
        z.object({ confirmed: z.boolean(), reference: z.string() }),
      )
      setMessage(`${result.reference} collected successfully.`)
      setMessageTone('success')
      setPreview(null)
      setManualCode('')
      lastScanned.current = ''
      loadHistory()
    } catch (err) {
      const messageText = err instanceof AdminApiError ? err.message : 'Confirmation failed.'
      setMessage(messageText)
      setMessageTone('error')
    } finally {
      setBusy(false)
    }
  }

  if (!organizationId) return <EmptyState title="No organization selected" />

  return (
    <div>
      <PageHeader
        title="Collection"
        description="Verify and hand over orders using the customer's collection QR or code."
      />

      <div className="mb-4 flex gap-2">
        <Button size="sm" variant={mode === 'manual' ? 'primary' : 'outline'} onClick={() => setMode('manual')}>
          <Keyboard className="h-4 w-4" aria-hidden />
          Manual entry
        </Button>
        <Button size="sm" variant={mode === 'camera' ? 'primary' : 'outline'} onClick={() => setMode('camera')}>
          <Camera className="h-4 w-4" aria-hidden />
          Camera scan
        </Button>
      </div>

      {mode === 'camera' && (
        <div className="mb-4 rounded-lg border border-slate-200 bg-white p-5 shadow-card">
          <div id={scannerElementId} className="mx-auto max-w-sm overflow-hidden rounded-md" />
          {!cameraActive && !cameraError && <p className="mt-3 text-center text-sm text-slate-500">Starting camera…</p>}
          {cameraError && (
            <div className="mt-3 flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <CameraOff className="h-4 w-4 shrink-0" aria-hidden />
              {cameraError}
            </div>
          )}
          <p className="mt-3 text-xs text-slate-400">
            A detected QR fills the code below — nothing is marked collected until you confirm.
          </p>
        </div>
      )}

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-card">
        <Label htmlFor="collection-code">Collection code</Label>
        <div className="flex gap-2">
          <Input
            id="collection-code"
            value={manualCode}
            onChange={(event) => setManualCode(event.target.value)}
            placeholder="Paste or scan the customer's code"
            className="flex-1 font-mono"
          />
          <Button onClick={() => handlePreview(manualCode)} loading={busy} disabled={manualCode.trim().length < 10}>
            <ScanLine className="h-4 w-4" aria-hidden />
            Look up
          </Button>
        </div>

        {message && (
          <div
            className={`mt-3 rounded-md border p-3 text-sm ${
              messageTone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
            role="status"
          >
            {message}
          </div>
        )}

        {preview && (
          <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-900">{preview.reference}</span>
              <span className="text-sm text-slate-500">{preview.customerName}</span>
            </div>
            <ul className="mt-2 space-y-1 text-sm text-slate-600">
              {preview.items.map((item, index) => (
                <li key={index}>
                  {item.quantity}× {item.productName} ({item.variantName})
                  {item.customization ? ` — ${item.customization}` : ''}
                </li>
              ))}
            </ul>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge tone={preview.paymentStatus === 'paid' ? 'success' : 'warning'}>
                Payment: {preview.paymentStatus}
              </StatusBadge>
              <StatusBadge tone="neutral">Fulfillment: {preview.fulfillmentStatus.replace('_', ' ')}</StatusBadge>
              <span className="text-sm font-medium text-slate-700">{formatRM(preview.totalSen)}</span>
            </div>
            <Button className="mt-3" onClick={handleConfirm} loading={busy}>
              Confirm collection
            </Button>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white shadow-card">
        <h2 className="border-b border-slate-100 p-5 text-sm font-semibold text-slate-900">Recent collections</h2>
        {history.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">No collections recorded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {history.map((entry, index) => (
              <li key={index} className="flex items-center justify-between px-5 py-3 text-sm">
                <span className="font-medium text-slate-800">{entry.reference}</span>
                <span className="text-slate-500">
                  {new Date(entry.collectedAt).toLocaleTimeString('en-MY', { timeZone: 'Asia/Kuala_Lumpur' })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
