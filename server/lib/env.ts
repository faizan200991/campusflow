/**
 * Firebase Admin SDK boundary for trusted server operations
 * (Vercel serverless API routes, Phase 02+).
 *
 * The Admin SDK must never be imported by browser code. Credentials are
 * resolved from `FIREBASE_SERVICE_ACCOUNT_PATH` or inline JSON for serverless.
 */

export interface AdminEnvConfig {
  firebaseProjectId: string
  serviceAccountPath?: string
  serviceAccountJson?: string
  ilmu: {
    baseUrl: string
    apiKey?: string
    model: string
  }
}

export class MissingEnvError extends Error {
  constructor(public readonly missing: string[]) {
    super(`Missing required server environment variables: ${missing.join(', ')}`)
    this.name = 'MissingEnvError'
  }
}

/**
 * Validate server environment. Throws MissingEnvError listing everything that
 * is absent, so operators fix config in one round-trip.
 */
export function loadAdminConfig(env: Record<string, string | undefined> = process.env): AdminEnvConfig {
  const missing: string[] = []
  if (!env.FIREBASE_PROJECT_ID) missing.push('FIREBASE_PROJECT_ID')
  if (!env.FIREBASE_SERVICE_ACCOUNT_PATH && !env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    missing.push('FIREBASE_SERVICE_ACCOUNT_PATH or FIREBASE_SERVICE_ACCOUNT_JSON')
  }
  if (!env.ILMU_API_KEY) missing.push('ILMU_API_KEY')
  if (missing.length > 0) throw new MissingEnvError(missing)

  return {
    firebaseProjectId: env.FIREBASE_PROJECT_ID!,
    serviceAccountPath: env.FIREBASE_SERVICE_ACCOUNT_PATH,
    serviceAccountJson: env.FIREBASE_SERVICE_ACCOUNT_JSON,
    ilmu: {
      baseUrl: env.ILMU_API_BASE_URL || 'https://api.ilmu.ai/v1',
      apiKey: env.ILMU_API_KEY,
      model: env.ILMU_MODEL || 'ilmu-mini-v3.3',
    },
  }
}
