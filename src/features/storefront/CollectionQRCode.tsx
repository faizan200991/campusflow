import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Copy, Check, Download } from 'lucide-react'
import { Button } from '@/components/ui/Button'

/**
 * Real, scannable QR code rendered from the actual collection credential.
 * Generated fully client-side (no third-party QR services); the credential
 * only ever appears inside the QR payload and the visible text.
 */
export function CollectionQRCode({ credential }: { credential: string }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    QRCode.toDataURL(credential, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0e1211', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url)
      })
      .catch(() => {
        if (!cancelled) setDataUrl(null)
      })
    return () => {
      cancelled = true
    }
  }, [credential])

  const download = () => {
    if (!dataUrl) return
    const link = document.createElement('a')
    link.href = dataUrl
    link.download = `campusflow-collection-${credential.slice(0, 8)}.png`
    link.click()
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded-md border border-brand-200 bg-brand-50 p-4 sm:flex-row sm:items-start">
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={`Collection QR code for credential ${credential}`}
          className="h-40 w-40 rounded-md border border-brand-200 bg-white"
        />
      ) : (
        <div className="flex h-40 w-40 items-center justify-center rounded-md border border-brand-200 bg-white text-xs text-slate-400">
          Generating QR…
        </div>
      )}
      <div className="min-w-0 flex-1 text-center sm:text-left">
        <p className="text-sm font-medium text-brand-900">Collection code</p>
        <p className="mt-1 font-mono text-lg tracking-widest text-brand-900">{credential}</p>
        <p className="mt-1 text-xs text-brand-800/80">
          Show this QR or the code when collecting your order.
        </p>
        <div className="mt-2 flex justify-center gap-2 sm:justify-start">
          <Button
            variant="outline"
            size="sm"
            aria-label="Copy collection code"
            onClick={async () => {
              await navigator.clipboard.writeText(credential)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
          >
            {copied ? <Check className="h-4 w-4 text-emerald-700" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
            Copy code
          </Button>
          {dataUrl && (
            <Button variant="outline" size="sm" onClick={download} aria-label="Download QR image">
              <Download className="h-4 w-4" aria-hidden />
              QR
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
