/**
 * Firebase client singleton with emulator support.
 *
 * - Configuration comes exclusively from VITE_FIREBASE_* env vars.
 * - Emulator mode activates only when VITE_USE_FIREBASE_EMULATORS=true AND
 *   the build is not production (import.meta.env.PROD). Production bundles
 *   can never connect to the emulator by configuration accident.
 * - When credentials are missing, `firebaseClientConfig` is null and the UI
 *   shows a configuration-required state. No mock data substitution.
 */

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app'
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore'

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
  const complete = Object.values(values).every(
    (value) => typeof value === 'string' && value.length > 0,
  )
  return complete ? (values as FirebaseClientConfig) : null
}

export const firebaseClientConfig: FirebaseClientConfig | null = readClientConfig()
export const isFirebaseConfigured = firebaseClientConfig !== null

const emulatorRequested = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true'
/** Emulator connections are only allowed outside production builds. */
export const useEmulator = emulatorRequested && !import.meta.env.PROD

function getFirebaseApp(): FirebaseApp | null {
  if (!firebaseClientConfig) return null
  // initializeApp is idempotent per name; guard against HMR double-init.
  return getApps().length > 0 ? getApps()[0]! : initializeApp(firebaseClientConfig)
}

let authInstance: Auth | null = null
let firestoreInstance: Firestore | null = null

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp()
  if (!app) return null
  if (!authInstance) {
    authInstance = getAuth(app)
    if (useEmulator) {
      connectAuthEmulator(authInstance, 'http://127.0.0.1:9099')
    }
  }
  return authInstance
}

export function getFirebaseFirestore(): Firestore | null {
  const app = getFirebaseApp()
  if (!app) return null
  if (!firestoreInstance) {
    firestoreInstance = getFirestore(app)
    if (useEmulator) {
      connectFirestoreEmulator(firestoreInstance, '127.0.0.1', 8080)
    }
  }
  return firestoreInstance
}
