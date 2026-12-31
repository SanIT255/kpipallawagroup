import { Copy, KeyRound, Pencil, Plus, Trash2, UserCheck, UserX } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Alert, Button, Card, ConfirmDialog, Empty, Field, IconButton, LoadError, Loading, Modal, PageHeader, useToast } from '../../components/ui'
import { errorMessage, getEmployees, getTargets, manageAccount, saveTargets, updateEmployee } from '../../lib/api'
import { periodLabel, periodOf, today } from '../../lib/dates'
import { isValidTarget } from '../../lib/kpi'
import { POSITIONS, type Employee, type Position } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'

type Dialog =
  | { kind: 'add' }
  | { kind: 'edit' | 'reset' | 'delete' | 'toggle'; employee: Employee }
  | { kind: 'credentials'; name: string; email: string; password: string; warning?: string }

/** Password acak tanpa karakter yang mudah tertukar (0/O, 1/l/I). */
function generatePassword(length = 12) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  let out = ''
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length))) {
      if (b < alphabet.length * 4 && out.length < length) out += alphabet[b % alphabet.length]
    }
  }
  return out
}

const rethrow = (e: unknown): never => {
  throw new Error(errorMessage(e))
}

function EmployeeForm({ employee, target, onClose, onDone }: {
  employee?: Employee; target?: number; onClose: () => void
  onDone: (created?: { name: string; email: string; password: string; warning?: string }) => void
}) {
  const now = periodOf(today())
  const [name, setName] = useState(employee?.full_name ?? '')
  const [email, setEmail] = useState(employee?.email ?? '')
  const [position, setPosition] = useState<Position | ''>(employee?.position ?? '')
  const [goal, setGoal] = useState(target ? String(target) : '')
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const errors = {
    name: name.trim().length >= 2 ? undefined : 'Isi nama lengkap.',
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? undefined : 'Isi email yang valid.',
    position: position ? undefined : 'Pilih jabatan.',
    goal: !goal || isValidTarget(goal) ? undefined : 'Isi angka bulat 1 sampai 10.000.',
  }
  const err = (k: keyof typeof errors) => (submitted ? errors[k] : undefined)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (Object.values(errors).some(Boolean) || !position || busy) return
    setBusy(true)
    setError('')
    const mail = email.trim().toLowerCase()
    const full_name = name.trim()
    const newTarget = goal ? Number(goal) : null
    try {
      if (!employee) {
        const password = generatePassword()
        const { id } = await manageAccount({ action: 'create', full_name, email: mail, password, position })
        // Akun sudah jadi. Kalau target gagal, password tetap harus ditampilkan.
        let warning: string | undefined
        if (newTarget) {
          await saveTargets(now, new Map([[id, newTarget]])).catch(() => {
            warning = 'Akun sudah dibuat, tetapi targetnya gagal disimpan. Atur lewat menu Target KPI.'
          })
        }
        return onDone({ name: full_name, email: mail, password, warning })
      }
      if (mail !== employee.email) await manageAccount({ action: 'update_email', id: employee.id, email: mail })
      if (full_name !== employee.full_name || position !== employee.position) await updateEmployee(employee.id, { full_name, position })
      if (newTarget !== (target ?? null)) await saveTargets(now, new Map([[employee.id, newTarget]]))
      onDone()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <Modal title={employee ? 'Edit karyawan' : 'Tambah karyawan'} onClose={onClose} locked={busy}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Nama lengkap" error={err('name')}>
          {(p) => <input {...p} className="field" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field label="Email" error={err('email')} hint="Dipakai untuk login.">
          {(p) => <input {...p} type="email" className="field" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Field
          label="Jabatan" error={err('position')}
          hint={employee && position && position !== employee.position ? `Berlaku mulai ${periodLabel(now)}. KPI bulan sebelumnya tidak berubah. Periksa juga targetnya.` : undefined}
        >
          {(p) => (
            <select {...p} className="field" value={position} onChange={(e) => setPosition(e.target.value as Position)}>
              {!position && <option value="">Pilih jabatan</option>}
              {Object.entries(POSITIONS).map(([v, c]) => <option key={v} value={v}>{c.label}</option>)}
            </select>
          )}
        </Field>
        <Field label={`Target KPI ${periodLabel(now)}`} optional error={err('goal')} hint="Bulan lain diatur di menu Target KPI.">
          {(p) => <input {...p} inputMode="numeric" maxLength={5} className="field" value={goal} onChange={(e) => setGoal(e.target.value.trim())} />}
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Batal</Button>
          <Button type="submit" busy={busy}>{employee ? 'Simpan' : 'Buat akun'}</Button>
        </div>
      </form>
    </Modal>
  )
}

function Credentials({ name, email, password, warning, onClose }: { name: string; email: string; password: string; warning?: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const text = `Email: ${email}\nPassword: ${password}`
  return (
    <Modal title="Data login karyawan" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-muted">Berikan data ini kepada {name}. Password hanya ditampilkan sekali, dan sebaiknya langsung diganti lewat menu Akun Saya.</p>
        <dl className="space-y-3 rounded-lg bg-canvas p-4">
          <div><dt className="text-xs text-muted">Email</dt><dd className="font-semibold wrap-anywhere">{email}</dd></div>
          <div><dt className="text-xs text-muted">Password</dt><dd className="font-mono text-lg font-semibold">{password}</dd></div>
        </dl>
        {warning && <Alert>{warning}</Alert>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false))}>
            <Copy aria-hidden /> {copied ? 'Tersalin' : 'Salin'}
          </Button>
          <Button onClick={onClose}>Selesai</Button>
        </div>
      </div>
    </Modal>
  )
}

export default function Employees() {
  const toast = useToast()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const now = periodOf(today())
  const { data, error, reload } = useAsync(async () => {
    const [employees, targets] = await Promise.all([getEmployees(), getTargets(now)])
    return { employees: employees.sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.full_name.localeCompare(b.full_name, 'id')), targets }
  }, [])
  const close = () => setDialog(null)
  const done = (message: string) => {
    close()
    toast(message)
    void reload()
  }

  return (
    <>
      <PageHeader title="Karyawan" subtitle={data && `${data.employees.filter((e) => e.is_active).length} akun aktif`}>
        <Button onClick={() => setDialog({ kind: 'add' })}><Plus aria-hidden /> Tambah karyawan</Button>
      </PageHeader>

      {error ? <LoadError message={error} retry={reload} /> : !data ? <Loading /> : (
        <Card flush>
          {!data.employees.length ? <Empty title="Belum ada karyawan">Tambah karyawan untuk mulai mencatat KPI.</Empty> : (
            <ul className="divide-y divide-line">
              {data.employees.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="flex flex-wrap items-center gap-2">
                      <Link to={`/direktur/karyawan/${e.id}`} className="font-semibold wrap-anywhere hover:text-brand hover:underline">{e.full_name}</Link>
                      {!e.is_active && <span className="rounded-md bg-canvas px-2 py-0.5 text-xs font-semibold text-muted">Nonaktif</span>}
                    </p>
                    <p className="text-muted wrap-anywhere">{e.email}</p>
                  </div>
                  <div className="basis-44">
                    <p>{POSITIONS[e.position].label}</p>
                    <p className="text-xs text-muted">
                      {data.targets.has(e.id) ? `Target ${data.targets.get(e.id)} ${POSITIONS[e.position].unit}/bulan` : 'Target belum diatur'}
                    </p>
                  </div>
                  <div className="-ml-2.5 flex sm:ml-0">
                    <IconButton label={`Edit ${e.full_name}`} onClick={() => setDialog({ kind: 'edit', employee: e })}><Pencil /></IconButton>
                    <IconButton label={`Reset password ${e.full_name}`} onClick={() => setDialog({ kind: 'reset', employee: e })}><KeyRound /></IconButton>
                    <IconButton label={`${e.is_active ? 'Nonaktifkan' : 'Aktifkan'} ${e.full_name}`} onClick={() => setDialog({ kind: 'toggle', employee: e })}>
                      {e.is_active ? <UserX /> : <UserCheck />}
                    </IconButton>
                    <IconButton label={`Hapus ${e.full_name}`} className="hover:text-bad" onClick={() => setDialog({ kind: 'delete', employee: e })}><Trash2 /></IconButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {dialog?.kind === 'add' && (
        <EmployeeForm onClose={close} onDone={(created) => { void reload(); setDialog(created ? { kind: 'credentials', ...created } : null) }} />
      )}
      {dialog?.kind === 'edit' && (
        <EmployeeForm employee={dialog.employee} target={data?.targets.get(dialog.employee.id)} onClose={close} onDone={() => done('Data karyawan disimpan')} />
      )}
      {dialog?.kind === 'credentials' && <Credentials {...dialog} onClose={close} />}
      {dialog?.kind === 'reset' && (
        <ConfirmDialog title="Reset password?" confirmLabel="Reset password" onClose={close}
          onConfirm={async () => {
            const { id, full_name, email } = dialog.employee
            const password = generatePassword()
            await manageAccount({ action: 'reset_password', id, password })
            setDialog({ kind: 'credentials', name: full_name, email, password })
          }}>
          Password lama <strong className="text-ink">{dialog.employee.full_name}</strong> tidak akan berlaku lagi. Password baru ditampilkan setelah ini.
        </ConfirmDialog>
      )}
      {dialog?.kind === 'toggle' && (
        <ConfirmDialog title={dialog.employee.is_active ? 'Nonaktifkan akun?' : 'Aktifkan akun?'} confirmLabel={dialog.employee.is_active ? 'Nonaktifkan' : 'Aktifkan'} onClose={close}
          onConfirm={async () => {
            await updateEmployee(dialog.employee.id, { is_active: !dialog.employee.is_active }).catch(rethrow)
            done(dialog.employee.is_active ? 'Akun dinonaktifkan' : 'Akun diaktifkan')
          }}>
          {dialog.employee.is_active
            ? <><strong className="text-ink">{dialog.employee.full_name}</strong> tidak bisa lagi membuka aplikasi. Riwayat pekerjaannya tetap tersimpan.</>
            : <><strong className="text-ink">{dialog.employee.full_name}</strong> bisa login dan mencatat pekerjaan lagi.</>}
        </ConfirmDialog>
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog title="Hapus akun?" confirmLabel="Hapus permanen" onClose={close}
          onConfirm={async () => {
            await manageAccount({ action: 'delete', id: dialog.employee.id })
            done('Akun dihapus')
          }}>
          Akun <strong className="text-ink">{dialog.employee.full_name}</strong> dan targetnya dihapus permanen. Akun yang sudah punya riwayat pekerjaan tidak bisa dihapus, hanya dinonaktifkan.
        </ConfirmDialog>
      )}
    </>
  )
}
