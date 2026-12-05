/**
 * Server env validation (Phase 02 update).
 * Admin SDK credentials are validated lazily in server/lib/firebase/admin.ts;
 * this module keeps the legacy contract used by Phase 01 tests.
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

export function loadAdminConfig(env: Record<string, string | undefined> = process.env): AdminEnvConfig {
  const missing: string[] = []
  const emulator = Boolean(env.FIRESTORE_EMULATOR_HOST)

  if (!emulator && !env.FIREBASE_PROJECT_ID) missing.push('FIREBASE_PROJECT_ID')
  if (!emulator && !env.FIREBASE_SERVICE_ACCOUNT_PATH && !env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    missing.push('FIREBASE_SERVICE_ACCOUNT_PATH or FIREBASE_SERVICE_ACCOUNT_JSON')
  }
  // ILMU is a Phase 06 concern — not required in Phase 02.
  if (missing.length > 0) throw new MissingEnvError(missing)

  return {
    firebaseProjectId: env.FIREBASE_PROJECT_ID || 'campusflow-demo',
    serviceAccountPath: env.FIREBASE_SERVICE_ACCOUNT_PATH,
    serviceAccountJson: env.FIREBASE_SERVICE_ACCOUNT_JSON,
    ilmu: {
      baseUrl: env.ILMU_API_BASE_URL || 'https://api.ilmu.ai/v1',
      apiKey: env.ILMU_API_KEY,
      model: env.ILMU_MODEL || 'ilmu-mini-v3.3',
    },
  }
}
