import type { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { getProfile } from '../lib/api'
import { supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'

type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'error'; retry: () => void }
  | { status: 'no-access'; reason: 'missing' | 'inactive' }
  | { status: 'ready'; profile: Profile }

const AuthContext = createContext<AuthState>({ status: 'loading' })
export const useAuth = () => useContext(AuthContext)

export function useProfile(): Profile {
  const auth = useAuth()
  if (auth.status !== 'ready') throw new Error('useProfile dipakai sebelum login')
  return auth.profile
}

export const signOut = () => supabase.auth.signOut({ scope: 'local' })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const userId = session === undefined ? undefined : (session?.user.id ?? null)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (userId === undefined) return
    if (userId === null) return setState({ status: 'signed-out' })
    let stale = false
    setState({ status: 'loading' })
    getProfile(userId).then(
      (profile) => {
        if (stale) return
        if (!profile) setState({ status: 'no-access', reason: 'missing' })
        else if (!profile.is_active) setState({ status: 'no-access', reason: 'inactive' })
        else setState({ status: 'ready', profile })
      },
      () => !stale && setState({ status: 'error', retry: () => setAttempt((n) => n + 1) }),
    )
    return () => {
      stale = true
    }
  }, [userId, attempt])

  return <AuthContext value={state}>{children}</AuthContext>
}
