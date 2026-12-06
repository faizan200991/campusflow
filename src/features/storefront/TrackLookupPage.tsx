import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ScanLine } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input, Label, FieldError } from '@/components/ui/Field'
import { PageHeader } from '@/components/shared/PageHeader'

/**
 * Track lookup: students paste either the full tracking link from their
 * confirmation page or the tracking code itself. The code is the only key —
 * an order reference never grants access.
 */
export function TrackLookupPage() {
  const navigate = useNavigate()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  const extractToken = (raw: string): string | null => {
    const input = raw.trim()
    if (!input) return null
    // Full link: https://host/order/<token> or /order/<token>
    const linkMatch = input.match(/\/order\/([A-Za-z0-9_-]{20,})/)
    if (linkMatch) return linkMatch[1] ?? null
    // Bare token
    if (/^[A-Za-z0-9_-]{20,}$/.test(input)) return input
    return null
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    const token = extractToken(value)
    if (!token) {
      setError('Paste the full tracking link from your order confirmation, or the tracking code itself.')
      return
    }
    navigate(`/order/${token}`)
  }

  return (
    <div className="mx-auto max-w-xl py-8">
      <PageHeader
        title="Track an Order"
        description="Enter the tracking link or code from your order confirmation."
      />
      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-slate-200 bg-white p-6 shadow-card"
        noValidate
      >
        <Label htmlFor="track-input">Tracking link or code</Label>
        <Input
          id="track-input"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="https://campusflow…/order/… or the code itself"
          className="font-mono text-sm"
          autoComplete="off"
        />
        <FieldError>{error}</FieldError>
        <Button type="submit" className="mt-4">
          <ScanLine className="h-4 w-4" aria-hidden />
          Track order
        </Button>
        <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <p>
            Your tracking link is the secure key to your order — treat it like a password and
            don't share it publicly. Your order reference (e.g. CF-XXX-0001) alone cannot
            access order details.
          </p>
        </div>
      </form>
    </div>
  )
}
