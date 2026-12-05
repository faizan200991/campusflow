import { describe, expect, it } from 'vitest'
import { normalizePrivateKey, parseServiceAccountJson } from '../server/lib/firebase/admin'
import { loadAdminConfig, MissingEnvError } from '../server/lib/env'
import { createOrderRequestSchema } from '@shared/schemas/api'

describe('service account parsing', () => {
  it('normalizes escaped newlines in private keys', () => {
    expect(normalizePrivateKey('-----BEGIN-----\\nMIIE\\n-----END-----')).toBe(
      '-----BEGIN-----\nMIIE\n-----END-----',
    )
    expect(normalizePrivateKey('already\nreal')).toBe('already\nreal')
  })

  it('parses a service account JSON and validates required fields', () => {
    const json = JSON.stringify({
      project_id: 'campusflow-web',
      client_email: 'firebase-adminsdk@campusflow-web.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n',
    })
    const parsed = parseServiceAccountJson(json)
    expect(parsed.projectId).toBe('campusflow-web')
    expect(parsed.privateKey).toContain('\n')
  })

  it('rejects incomplete service account JSON', () => {
    expect(() => parseServiceAccountJson(JSON.stringify({ project_id: 'x' }))).toThrow(/missing/)
  })
})

describe('server env validation', () => {
  it('emulator mode does not require production credentials', () => {
    const config = loadAdminConfig({ FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' })
    expect(config.firebaseProjectId).toBe('campusflow-demo')
  })

  it('production mode requires project id and service account', () => {
    expect(() => loadAdminConfig({})).toThrow(MissingEnvError)
    try {
      loadAdminConfig({})
    } catch (error) {
      const missing = (error as MissingEnvError).missing
      expect(missing).toContain('FIREBASE_PROJECT_ID')
      expect(missing).toContain('FIREBASE_SERVICE_ACCOUNT_PATH or FIREBASE_SERVICE_ACCOUNT_JSON')
    }
  })
})

describe('checkout API schema', () => {
  it('requires an idempotency key of sufficient length', () => {
    const base = {
      organizationId: 'org1',
      campaignId: 'camp1',
      customerName: 'Test',
      items: [{ productId: 'p1', variantId: 'v1', quantity: 1 }],
    }
    expect(createOrderRequestSchema.safeParse({ ...base, idempotencyKey: 'short' }).success).toBe(false)
    expect(createOrderRequestSchema.safeParse({ ...base, idempotencyKey: 'a1b2c3d4e5' }).success).toBe(true)
  })

  it('rejects oversized item arrays and quantities', () => {
    const item = { productId: 'p1', variantId: 'v1', quantity: 1 }
    const many = Array.from({ length: 51 }, () => item)
    expect(
      createOrderRequestSchema.safeParse({
        organizationId: 'o', campaignId: 'c', customerName: 'X', items: many, idempotencyKey: '12345678',
      }).success,
    ).toBe(false)
    expect(
      createOrderRequestSchema.safeParse({
        organizationId: 'o', campaignId: 'c', customerName: 'X',
        items: [{ ...item, quantity: 100 }], idempotencyKey: '12345678',
      }).success,
    ).toBe(false)
  })
})
