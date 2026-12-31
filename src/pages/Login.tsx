import { useState, type FormEvent } from 'react'
import { Logo } from '../components/Layout'
import { Alert, Button, Field } from '../components/ui'
import { errorMessage } from '../lib/api'
import { openedFromBrokenLink, supabase } from '../lib/supabase'

export function Login() {
  const [mode, setMode] = useState<'login' | 'forgot'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(openedFromBrokenLink ? 'Link sudah kedaluwarsa atau pernah dipakai. Minta link baru.' : '')
  const [sent, setSent] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) {
        setError(
          error.code === 'invalid_credentials' ? 'Email atau password salah.'
            : error.status === 429 ? 'Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.'
              : errorMessage(error),
        )
      }
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin + window.location.pathname,
      })
      if (error) setError(error.status === 429 ? 'Terlalu banyak permintaan. Coba lagi nanti, atau minta direktur mereset password.' : errorMessage(error))
      else setSent(true)
    }
    setBusy(false)
  }

  const switchMode = (m: typeof mode) => {
    setMode(m)
    setError('')
    setSent(false)
  }

  return (
    <main className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[2fr_3fr]">
      <div className="flex flex-col justify-between bg-navy px-6 py-5 text-white lg:p-10">
        <Logo />
        <p className="hidden max-w-xs text-2xl leading-snug font-bold tracking-tight text-balance lg:block">
          Catat pekerjaan, pantau KPI bulanan tim Design dan Media Sosial.
        </p>
      </div>
      <div className="flex flex-1 justify-center px-6 pt-12 pb-10 lg:items-center lg:bg-white lg:pt-10">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{mode === 'login' ? 'Masuk' : 'Lupa password'}</h1>
            <p className="mt-1 text-muted">
              {mode === 'login' ? 'Gunakan email dan password dari direktur.' : 'Link untuk membuat password baru akan dikirim ke email Anda.'}
            </p>
          </div>
          {sent ? (
            <Alert tone="success">Kalau email ini terdaftar, link sudah dikirim. Periksa juga folder spam.</Alert>
          ) : (
            <>
              <Field label="Email">
                {(p) => <input {...p} type="email" required autoComplete="username" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />}
              </Field>
              {mode === 'login' && (
                <Field label="Password">
                  {(p) => <input {...p} type="password" required autoComplete="current-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />}
                </Field>
              )}
              {error && <Alert>{error}</Alert>}
              <Button type="submit" busy={busy} className="w-full">{mode === 'login' ? 'Masuk' : 'Kirim link'}</Button>
            </>
          )}
          <button type="button" className="py-2 font-semibold text-brand hover:underline" onClick={() => switchMode(mode === 'login' ? 'forgot' : 'login')}>
            {mode === 'login' ? 'Lupa password?' : 'Kembali ke halaman masuk'}
          </button>
        </form>
      </div>
    </main>
  )
}
