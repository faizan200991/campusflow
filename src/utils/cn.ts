/** Tiny class-name joiner to avoid pulling in extra dependencies in Phase 01. */
export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ')
}
