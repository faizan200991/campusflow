/**
 * Money utilities — all amounts are integer Malaysian sen.
 * Never use floating-point arithmetic for monetary values.
 */

export function formatRM(amountSen: number): string {
  if (!Number.isInteger(amountSen) || amountSen < 0) {
    throw new Error(`Invalid sen amount: ${amountSen}`)
  }
  const ringgit = Math.floor(amountSen / 100)
  const sen = amountSen % 100
  const ringgitFormatted = ringgit.toLocaleString('en-MY')
  return `RM ${ringgitFormatted}.${sen.toString().padStart(2, '0')}`
}

/** Parse a user-entered ringgit amount (e.g. "12.50") into sen. */
export function parseRinggitToSen(input: string): number | null {
  const trimmed = input.trim()
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(trimmed)) return null
  const [ringgitPart = '0', senPart] = trimmed.split('.')
  const ringgit = Number(ringgitPart)
  const sen = Number((senPart ?? '0').padEnd(2, '0'))
  return ringgit * 100 + sen
}

export function computeLineTotalSen(unitPriceSen: number, quantity: number): number {
  if (!Number.isInteger(unitPriceSen) || unitPriceSen < 0) {
    throw new Error(`Invalid unit price: ${unitPriceSen}`)
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new Error(`Invalid quantity: ${quantity}`)
  }
  return unitPriceSen * quantity
}

export function computeOrderTotalSen(lineTotalsSen: number[]): number {
  return lineTotalsSen.reduce((sum, line) => {
    if (!Number.isInteger(line) || line < 0) throw new Error(`Invalid line total: ${line}`)
    return sum + line
  }, 0)
}
