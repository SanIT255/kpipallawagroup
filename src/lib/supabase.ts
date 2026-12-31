import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const isConfigured = Boolean(url && key)

// Link dari email Supabase menaruh hasilnya di hash URL. Dibaca sebelum client dibuat,
// karena client langsung membersihkan hash setelah memprosesnya.
const hash = new URLSearchParams(window.location.hash.replace(/^#\/?/, ''))
export const openedFromRecoveryLink = hash.get('type') === 'recovery' && hash.has('access_token')
export const openedFromBrokenLink = hash.has('error_code')

export const supabase = createClient(url || 'http://localhost', key || 'belum-diatur', {
  auth: { flowType: 'implicit' },
})

/** Tunggu client memproses hash, lalu sisakan URL bersih untuk HashRouter. */
export async function prepareAuth() {
  await supabase.auth.getSession()
  if (hash.has('access_token') || hash.has('error_code')) {
    window.history.replaceState(null, '', window.location.pathname + '#/')
  }
}
