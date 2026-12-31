import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { demo } from './vite.demo.ts'

/** Build dihentikan kalau kunci rahasia tidak sengaja dipasang di frontend. */
function assertPublicKey(key: string | undefined) {
  if (!key) return
  let secret = key.startsWith('sb_secret_')
  const payload = key.split('.')[1]
  if (payload) {
    try {
      secret ||= JSON.parse(Buffer.from(payload, 'base64url').toString()).role === 'service_role'
    } catch {
      // bukan JWT
    }
  }
  if (secret) {
    throw new Error(
      'VITE_SUPABASE_PUBLISHABLE_KEY berisi secret/service_role key. Ganti dengan publishable (anon) key, lalu buat ulang secret key tersebut di Supabase.',
    )
  }
}

export default defineConfig(({ mode }) => {
  if (mode === 'demo') {
    return {
      base: './',
      publicDir: false,
      plugins: [demo(), react(), tailwindcss()],
      build: { assetsInlineLimit: 1e8, chunkSizeWarningLimit: 5000, rolldownOptions: { output: { codeSplitting: false } } },
    }
  }
  assertPublicKey(loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_PUBLISHABLE_KEY)
  return {
    // Path relatif: build yang sama jalan di https://user.github.io/nama-repo/ maupun domain sendiri.
    base: './',
    plugins: [react(), tailwindcss()],
  }
})
