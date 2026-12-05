/**
 * Firebase client-side boundary.
 *
 * Phase 01: no live credentials are required — when env vars are absent the
 * app runs in "not configured" mode and callers must handle a null handle.
 * Phase 02 wires real authentication and Firestore access through this module.
 */

export interface FirebaseClientConfig {
  apiKey: string
  authDomain: string
  projectId: string
  storageBucket: string
  messagingSenderId: string
  appId: string
}

function readClientConfig(): FirebaseClientConfig | null {
  const env = import.meta.env
  const values = {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  }
  const complete = Object.values(values).every((value) => typeof value === 'string' && value.length > 0)
  return complete ? (values as FirebaseClientConfig) : null
}

export const firebaseClientConfig: FirebaseClientConfig | null = readClientConfig()

export const isFirebaseConfigured = firebaseClientConfig !== null
