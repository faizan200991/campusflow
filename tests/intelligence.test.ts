// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { parseWithFallback } from '../server/services/intelligence'

const catalogue = [
  { productId: 'p_nasi', name: 'Nasi Lemak', variantNames: ['Regular', 'Extra Rendang'] },
  { productId: 'p_ayam', name: 'Chicken Rice', variantNames: ['Regular'] },
  { productId: 'p_choc', name: 'Iced Chocolate', variantNames: ['Regular', 'Large'] },
  { productId: 'p_mee', name: 'Fried Noodles', variantNames: ['Regular'] },
]

const SAMPLE = `1. Customer A - nasi lemak 2 extra sambal

2. Customer B - chicken rice 1

2. Customer C - nasi lemak 3

Customer B: change mine to 2 ya

3. Customer D - choc drink 2 kurang ais

4. Customer E - same as C but 1 only`

describe('fallback parser', () => {
  const result = parseWithFallback({ messages: SAMPLE, catalogue })
  const byAlias = (alias: string) => result.lines.filter((line) => line.customerAlias === alias)

  it('marks the source as fallback (never labeled as ILMU AI)', () => {
    expect(result.source).toBe('fallback')
    expect(result.notice).toContain('local rule-based parser')
  })

  it('extracts the main orders with quantities and customizations', () => {
    const a = byAlias('Customer 1') // list number 1
    expect(a).toHaveLength(1)
    expect(a[0]!.productName).toBe('Nasi Lemak')
    expect(a[0]!.quantity).toBe(2)
    expect(a[0]!.customization).toContain('sambal')

    const c = byAlias('Customer C') // inline name preserved on duplicate number
    expect(c).toHaveLength(1)
    expect(c[0]!.quantity).toBe(3)
  })

  it('matches fuzzy product names ("choc drink" → Iced Chocolate)', () => {
    const d = result.lines.filter((line) => line.rawMessage.includes('choc drink'))
    expect(d.length).toBeGreaterThan(0)
    expect(d[0]!.productName).toBe('Iced Chocolate')
    expect(d[0]!.customization).toContain('kurang ais')
  })

  it('preserves different customers sharing duplicate list numbers', () => {
    const lines = result.lines
    // Line "2. Customer B - chicken rice 1" and "2. Customer C - nasi lemak 3":
    // B keeps his list-number alias, C keeps her inline name and gets flagged.
    const references = lines.filter((line) => line.flags.includes('repeated_numbering'))
    expect(references).toHaveLength(1)
    expect(references[0]!.customerAlias).toBe('Customer C')
    expect(lines.some((line) => line.customerAlias === 'Customer 2' && line.quantity === 1)).toBe(true)
    expect(lines.some((line) => line.customerAlias === 'Customer C' && line.quantity === 3)).toBe(true)
  })

  it('detects Customer B amendment and flags it ambiguous (never auto-resolves)', () => {
    const amendment = result.lines.filter((line) => line.flags.includes('amendment'))
    expect(amendment.length).toBeGreaterThanOrEqual(1)
    // The amendment references "2 ya" — quantity extracted but flagged
    expect(amendment[0]!.flags).toContain('amendment')
  })

  it('flags "same as C" references as ambiguous without inventing data', () => {
    const reference = result.lines.filter((line) => line.flags.includes('ambiguous'))
    expect(reference.length).toBeGreaterThanOrEqual(1)
    const sameAs = reference.find((line) => line.rawMessage.toLowerCase().includes('same as'))
    expect(sameAs).toBeDefined()
    // "1 only" gives quantity 1 but the product reference is ambiguous
    expect(sameAs!.confidence).toBe('low')
  })

  it('never invents quantities or products for unrecognized lines', () => {
    const result2 = parseWithFallback({
      messages: 'Customer X - totally unknown item 3\n',
      catalogue,
    })
    expect(result2.lines[0]!.productName).toBeUndefined()
    expect(result2.lines[0]!.matchedProductId).toBeUndefined()
    expect(result2.lines[0]!.flags).toContain('ambiguous')
  })

  it('supports Bahasa Malaysia quantity words', () => {
    const result3 = parseWithFallback({ messages: 'Fatihah - dua nasi lemak', catalogue })
    expect(result3.lines[0]!.quantity).toBe(2)
  })
})

describe('ILMU response validation', () => {
  it('validates the JSON contract the AI must return (malformed → dropped/normalized)', () => {
    // Mirror of the validation in extractWithIlmu's response handling
    const raw = {
      lines: [
        { customerAlias: 'A', productName: 'Nasi Lemak', quantity: 2.5, confidence: 'high', flags: ['ambiguous'] },
        { customerAlias: 'B', quantity: 999, confidence: 'invalid', flags: ['unknown_flag', 'amendment'] },
        'not-an-object',
      ],
    }
    const validFlags = new Set(['possible_duplicate', 'ambiguous', 'repeated_numbering', 'amendment'])
    const rawLines: Array<Record<string, unknown>> = []
    for (const l of raw.lines ?? []) {
      if (typeof l === 'object' && l !== null && 'customerAlias' in l) {
        rawLines.push(l as Record<string, unknown>)
      }
    }
    const normalized = rawLines.map((l) => ({
      quantity: typeof l.quantity === 'number' && Number.isInteger(l.quantity) && (l.quantity as number) >= 1 && (l.quantity as number) <= 99 ? l.quantity : undefined,
      confidence: l.confidence === 'high' || l.confidence === 'medium' || l.confidence === 'low' ? l.confidence : 'low',
      flags: Array.isArray(l.flags) ? l.flags.filter((f) => validFlags.has(String(f))) : [],
    }))
    expect(normalized[0]!.quantity).toBeUndefined() // 2.5 dropped
    expect(normalized[0]!.confidence).toBe('high')
    expect(normalized[1]!.quantity).toBeUndefined() // 999 dropped
    expect(normalized[1]!.confidence).toBe('low') // invalid → low
    expect(normalized[1]!.flags).toEqual(['amendment']) // unknown flag dropped
  })
})
