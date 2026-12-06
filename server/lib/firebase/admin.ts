/**
 * Firebase Admin SDK initialization — SERVER ONLY.
 *
 * This module must never be imported by browser code (it lives under server/
 * and api/). Credentials come from environment variables:
 *  - FIREBASE_PROJECT_ID
 *  - FIREBASE_SERVICE_ACCOUNT_JSON (inline JSON; for Vercel) or
 *  - FIREBASE_SERVICE_ACCOUNT_PATH (path to a git-ignored JSON file)
 *  - FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST for local dev
 *
 * The private key may arrive with literal "\n" escape sequences (common in
 * env-var platforms); those are normalized here.
 */

import { readFileSync } from 'node:fs'
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

export interface ServiceAccountInput {
  projectId: string
  clientEmail: string
  privateKey: string
}

export function normalizePrivateKey(privateKey: string): string {
  return privateKey.includes('\\n') ? privateKey.replace(/\\n/g, '\n') : privateKey
}

export function parseServiceAccountJson(json: string): ServiceAccountInput {
  const parsed = JSON.parse(json) as {
    project_id?: string
    client_email?: string
    private_key?: string
  }
  if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
    throw new Error('Service account JSON is missing project_id, client_email or private_key.')
  }
  return {
    projectId: parsed.project_id,
    clientEmail: parsed.client_email,
    privateKey: normalizePrivateKey(parsed.private_key),
  }
}

export interface AdminContext {
  app: App
  auth: ReturnType<typeof getAuth>
  firestore: ReturnType<typeof getFirestore>
  /** True when running against local emulators. */
  emulator: boolean
}

let cached: AdminContext | null = null

/**
 * Initialize (once) and return Admin SDK handles.
 * Emulator support: when FIRESTORE_EMULATOR_HOST is set, the Admin SDK talks
 * to the emulator automatically via that env var; we surface `emulator` so
 * services/tests know which environment they are hitting.
 */
export function getAdminContext(env: NodeJS.ProcessEnv = process.env): AdminContext {
  if (cached) return cached

  const emulator = Boolean(env.FIRESTORE_EMULATOR_HOST)
  let projectId: string
  let credential

  if (emulator) {
    projectId = env.FIREBASE_PROJECT_ID || 'campusflow-demo'
    // Emulator mode needs no real credential, but initializeApp requires a project id.
    credential = undefined
  } else {
    const json = env.FIREBASE_SERVICE_ACCOUNT_JSON
    const path = env.FIREBASE_SERVICE_ACCOUNT_PATH
    if (!env.FIREBASE_PROJECT_ID) {
      throw new Error('FIREBASE_PROJECT_ID is required when not using the emulator.')
    }
    projectId = env.FIREBASE_PROJECT_ID
    if (json) {
      const account = parseServiceAccountJson(json)
      if (account.projectId !== projectId) {
        throw new Error(
          `FIREBASE_PROJECT_ID ("${projectId}") does not match the service account project_id ("${account.projectId}"). ` +
          'Set FIREBASE_PROJECT_ID=campusflow-web and regenerate FIREBASE_SERVICE_ACCOUNT_JSON from the campusflow-web project.',
        )
      }
      credential = cert({
        projectId: account.projectId,
        clientEmail: account.clientEmail,
        privateKey: account.privateKey,
      })
    } else if (path) {
      // Synchronous fs read for local credential-path mode. Import node:fs
      // statically — it is a builtin and works in both CJS and ESM output.
      const account = parseServiceAccountJson(readFileSync(path, 'utf8'))
      if (account.projectId !== projectId) {
        throw new Error(
          `FIREBASE_PROJECT_ID ("${projectId}") does not match the service account project_id ("${account.projectId}").`,
        )
      }
      credential = cert({
        projectId: account.projectId,
        clientEmail: account.clientEmail,
        privateKey: account.privateKey,
      })
    } else {
      throw new Error(
        'Provide FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT_PATH (or use the emulator).',
      )
    }
  }

  const app =
    getApps().find((candidate) => candidate.name === 'campusflow-admin') ??
    initializeApp(
      credential ? { credential, projectId } : { projectId },
      'campusflow-admin',
    )

  cached = {
    app,
    auth: getAuth(app),
    firestore: getFirestore(app),
    emulator,
  }
  return cached
}

/** Test helper: clears the cached singleton between test runs. */
export function resetAdminContextForTests(): void {
  cached = null
}
