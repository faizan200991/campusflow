/**
 * Service-layer input types derived from the shared Zod schemas.
 *
 * The request schemas in shared/schemas/api.ts are the single source of truth:
 * services consume z.infer projections of them so handler parsing and service
 * signatures can never drift.
 */
import type { z } from 'zod'
import type {
  createOrderRequestSchema,
  createProductRequestSchema,
  importRowsRequestSchema,
} from '../../shared/schemas/api.js'

export type CreateOrderRequest = z.infer<typeof createOrderRequestSchema>
export type CreateProductInput = z.infer<typeof createProductRequestSchema>
export type ImportRowsRequest = z.infer<typeof importRowsRequestSchema>
