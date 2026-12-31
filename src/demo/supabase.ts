import { onChange, persist, setUser, store } from './store'

export const isConfigured = true
export const openedFromRecoveryLink = false
export const openedFromBrokenLink = false

const session = () => (store.userId ? { user: { id: store.userId } } : null)

/** Hanya bagian auth yang dipakai aplikasi. */
export const supabase = {
  auth: {
    onAuthStateChange(fn: (event: string, s: ReturnType<typeof session>) => void) {
      queueMicrotask(() => fn('INITIAL_SESSION', session()))
      const unsubscribe = onChange(() => fn('CHANGED', session()))
      return { data: { subscription: { unsubscribe } } }
    },
    async signOut() {
      setUser(null)
    },
    async signInWithPassword({ email, password }: { email: string; password: string }) {
      const user = store.profiles.find((p) => p.email === email.toLowerCase())
      if (!user || store.passwords[user.id] !== password) {
        return { error: { code: 'invalid_credentials', status: 400, message: 'Email atau password salah.' } }
      }
      setUser(user.id)
      return { error: null }
    },
    async resetPasswordForEmail() {
      return { error: { code: 'demo', status: 400, message: 'Versi demo tidak mengirim email. Password bisa direset oleh direktur di menu Karyawan.' } }
    },
    async updateUser({ password }: { password: string }) {
      if (store.passwords[store.userId!] === password) return { error: { code: 'same_password', message: '' } }
      store.passwords[store.userId!] = password
      persist()
      return { error: null }
    },
  },
}
