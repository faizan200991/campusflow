import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  type User,
} from 'firebase/auth'
import { getFirebaseAuth, isFirebaseConfigured } from '@/lib/firebase/client'

interface AuthContextValue {
  /** null until initial auth state resolution completes. */
  user: User | null
  authReady: boolean
  configured: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOutUser: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const configured = isFirebaseConfigured

  useEffect(() => {
    const auth = getFirebaseAuth()
    if (!auth) {
      // No credentials: resolution is "complete" with no user; UI shows config state.
      setAuthReady(true)
      return
    }
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser)
      setAuthReady(true)
    })
    return unsubscribe
  }, [])

  const value: AuthContextValue = {
    user,
    authReady,
    configured,
    signIn: async (email, password) => {
      const auth = getFirebaseAuth()
      if (!auth) throw new Error('Firebase is not configured')
      await signInWithEmailAndPassword(auth, email, password)
    },
    signOutUser: async () => {
      const auth = getFirebaseAuth()
      if (!auth) return
      await signOut(auth)
    },
    resetPassword: async (email) => {
      const auth = getFirebaseAuth()
      if (!auth) throw new Error('Firebase is not configured')
      await sendPasswordResetEmail(auth, email)
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
