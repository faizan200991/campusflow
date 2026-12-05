import { describe, expect, it } from 'vitest'
import {
  formatRM,
  parseRinggitToSen,
  computeLineTotalSen,
  computeOrderTotalSen,
} from '@shared/utils/money'

describe('money utilities', () => {
  it('formats sen to ringgit string', () => {
    expect(formatRM(0)).toBe('RM 0.00')
    expect(formatRM(5)).toBe('RM 0.05')
    expect(formatRM(1250)).toBe('RM 12.50')
    expect(formatRM(123456)).toBe('RM 1,234.56')
  })

  it('rejects invalid sen amounts', () => {
    expect(() => formatRM(12.5)).toThrow()
    expect(() => formatRM(-1)).toThrow()
  })

  it('parses ringgit input into sen', () => {
    expect(parseRinggitToSen('12.50')).toBe(1250)
    expect(parseRinggitToSen('5')).toBe(500)
    expect(parseRinggitToSen('0.05')).toBe(5)
    expect(parseRinggitToSen('1.5')).toBe(150)
  })

  it('rejects malformed ringgit input', () => {
    expect(parseRinggitToSen('abc')).toBeNull()
    expect(parseRinggitToSen('1.234')).toBeNull()
    expect(parseRinggitToSen('-3.00')).toBeNull()
    expect(parseRinggitToSen('')).toBeNull()
  })

  it('computes line totals without float drift', () => {
    expect(computeLineTotalSen(1050, 3)).toBe(3150)
    expect(computeLineTotalSen(999, 1)).toBe(999)
    expect(() => computeLineTotalSen(10.5, 1)).toThrow()
    expect(() => computeLineTotalSen(100, 0)).toThrow()
  })

  it('sums order totals', () => {
    expect(computeOrderTotalSen([1250, 300, 450])).toBe(2000)
    expect(computeOrderTotalSen([])).toBe(0)
    expect(() => computeOrderTotalSen([100, 1.5])).toThrow()
  })
})
