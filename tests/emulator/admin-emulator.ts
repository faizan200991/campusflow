/**
 * Emulator-only Admin SDK bootstrap for tests.
 * Avoids service-account credentials entirely; initializes against the
 * Firestore/Auth emulators with a dedicated test project id.
 */

import { initializeApp, deleteApp, type App } from 'firebase-admin/app'

let adminApp: App | null = null

export function initializeAdminForEmulator(projectId = 'campusflow-emulator-tests'): App {
  if (adminApp) return adminApp
  adminApp = initializeApp({ projectId }, 'campusflow-tests-admin')
  return adminApp
}

export async function teardownAdminForEmulator(): Promise<void> {
  if (adminApp) {
    await deleteApp(adminApp)
    adminApp = null
  }
}
