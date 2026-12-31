import { useState, type FormEvent } from 'react'
import { useProfile } from '../auth/AuthContext'
import { Alert, Button, Card, Field, PageHeader, useToast } from '../components/ui'
import { errorMessage } from '../lib/api'
import { supabase } from '../lib/supabase'
import { positionsLabel } from '../lib/types'

function PasswordForm({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) return setError('Password minimal 8 karakter.')
    if (password !== repeat) return setError('Kedua password belum sama.')
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) {
      return setError(
        error.code === 'same_password' ? 'Password baru harus berbeda dari yang lama.'
          : error.code === 'weak_password' ? 'Password terlalu lemah. Gunakan kombinasi yang lebih panjang.'
            : error.code === 'reauthentication_needed' ? 'Demi keamanan, keluar lalu login ulang sebelum mengganti password.'
              : errorMessage(error),
      )
    }
    setPassword('')
    setRepeat('')
    onDone()
  }

  return (
    <form onSubmit={submit} className="max-w-sm space-y-4">
      <Field label="Password baru" hint="Minimal 8 karakter.">
        {(p) => <input {...p} type="password" autoComplete="new-password" required maxLength={72} className="field" value={password} onChange={(e) => setPassword(e.target.value)} />}
      </Field>
      <Field label="Ulangi password baru">
        {(p) => <input {...p} type="password" autoComplete="new-password" required maxLength={72} className="field" value={repeat} onChange={(e) => setRepeat(e.target.value)} />}
      </Field>
      {error && <Alert>{error}</Alert>}
      <Button type="submit" busy={busy}>Simpan password</Button>
    </form>
  )
}

export function Account() {
  const me = useProfile()
  const toast = useToast()
  const facts = [['Nama', me.full_name], ['Email', me.email], ['Role', me.role === 'director' ? 'Direktur' : 'Karyawan']]
  if (me.positions.length) facts.push(['Jabatan', positionsLabel(me.positions)])
  return (
    <>
      <PageHeader title="Akun Saya" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Profil">
          <dl className="space-y-3">
            {facts.map(([k, v]) => (
              <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-semibold wrap-anywhere">{v}</dd></div>
            ))}
          </dl>
          {me.role === 'employee' && <p className="mt-4 text-xs text-muted">Hubungi direktur kalau ada data yang perlu diubah.</p>}
        </Card>
        <Card title="Ganti password"><PasswordForm onDone={() => toast('Password berhasil diganti')} /></Card>
      </div>
    </>
  )
}

/** Dibuka dari link "lupa password" di email. */
export function NewPasswordScreen({ onDone }: { onDone: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 p-6">
      <h1 className="text-2xl font-bold tracking-tight">Buat password baru</h1>
      <PasswordForm onDone={onDone} />
    </main>
  )
}
