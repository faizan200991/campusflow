/**
 * AI provider abstraction for Order Intelligence (Phase 06).
 *
 * Phase 01 defines only the contract. The ILMU implementation and the
 * deterministic fallback parser are implemented in Phase 06 — no live calls
 * happen in Phase 01.
 */

import type { ExtractedOrderLine } from '../../../shared/types/domain.js'

export interface ExtractOrdersRequest {
  /** Raw WhatsApp group messages in English, Bahasa Malaysia or Manglish. */
  messages: string[]
  /** Campaign product catalogue the extractor may match against. */
  catalogue: Array<{ productId: string; name: string; variantNames: string[] }>
}

export interface AiProvider {
  readonly name: string
  extractOrders(request: ExtractOrdersRequest): Promise<ExtractedOrderLine[]>
}

export interface IlmuProviderOptions {
  baseUrl: string
  apiKey: string
  model: string
}

/** ILMU-backed provider — implemented in Phase 06. */
export class IlmuAiProvider implements AiProvider {
  readonly name = 'ilmu'
  constructor(private readonly options: IlmuProviderOptions) {
    void this.options // used from Phase 06
  }
  async extractOrders(): Promise<ExtractedOrderLine[]> {
    throw new Error('ILMU Order Intelligence is implemented in Phase 06')
  }
}
