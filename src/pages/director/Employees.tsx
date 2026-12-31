import { Copy, KeyRound, Pencil, Plus, Trash2, UserCheck, UserX } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Alert, Button, Card, ConfirmDialog, Empty, Field, IconButton, LoadError, Loading, Modal, PageHeader, useToast } from '../../components/ui'
import { errorMessage, getEmployees, getTargets, manageAccount, saveTargets, updateEmployee } from '../../lib/api'
import { periodLabel, periodOf, today } from '../../lib/dates'
import { isValidTarget } from '../../lib/kpi'
import { POSITION_KEYS, POSITIONS, seatKey, type Employee, type Position, type SeatKey } from '../../lib/types'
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

function EmployeeForm({ employee, targets, onClose, onDone }: {
  employee?: Employee; targets?: Map<SeatKey, number>; onClose: () => void
  onDone: (created?: { name: string; email: string; password: string; warning?: string }) => void
}) {
  const now = periodOf(today())
  const [name, setName] = useState(employee?.full_name ?? '')
  const [email, setEmail] = useState(employee?.email ?? '')
  const [positions, setPositions] = useState<Position[]>(employee?.positions ?? [])
  const oldGoal = (p: Position) => String((employee && targets?.get(seatKey(employee.id, p))) ?? '')
  const [goals, setGoals] = useState<Record<Position, string>>({ designer: oldGoal('designer'), social_media_admin: oldGoal('social_media_admin') })
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const errors = {
    name: name.trim().length >= 2 ? undefined : 'Isi nama lengkap.',
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? undefined : 'Isi email yang valid.',
    positions: positions.length ? undefined : 'Pilih minimal satu jabatan.',
    goals: positions.every((p) => !goals[p] || isValidTarget(goals[p])) ? undefined : 'Isi angka bulat 1 sampai 10.000.',
  }
  const err = (k: keyof typeof errors) => (submitted ? errors[k] : undefined)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (Object.values(errors).some(Boolean) || busy) return
    setBusy(true)
    setError('')
    const mail = email.trim().toLowerCase()
    const full_name = name.trim()
    const goalChanges = (id: string) =>
      positions.filter((p) => goals[p] !== oldGoal(p)).map((position) => ({ employeeId: id, position, value: goals[position] ? Number(goals[position]) : null }))
    try {
      if (!employee) {
        const password = generatePassword()
        const { id } = await manageAccount({ action: 'create', full_name, email: mail, password, positions })
        // Akun sudah jadi. Kalau target gagal, password tetap harus ditampilkan.
        let warning: string | undefined
        await saveTargets(now, goalChanges(id)).catch(() => {
          warning = 'Akun sudah dibuat, tetapi targetnya gagal disimpan. Atur lewat menu Target KPI.'
        })
        return onDone({ name: full_name, email: mail, password, warning })
      }
      if (mail !== employee.email) await manageAccount({ action: 'update_email', id: employee.id, email: mail })
      if (full_name !== employee.full_name || positions.join() !== employee.positions.join()) await updateEmployee(employee.id, { full_name, positions })
      await saveTargets(now, goalChanges(employee.id))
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
        <fieldset>
          <legend className="mb-1.5 font-semibold">Jabatan dan target {periodLabel(now)}</legend>
          <div className={`divide-y divide-line rounded-lg border ${err('positions') ? 'border-bad-fill' : 'border-line'}`}>
            {POSITION_KEYS.map((p) => {
              const held = positions.includes(p)
              return (
                <div key={p} className="flex min-h-14 items-center justify-between gap-3 px-3 py-1.5">
                  <label className="flex flex-1 cursor-pointer items-center gap-2.5 py-2">
                    <input type="checkbox" className="size-4 accent-brand" checked={held}
                      onChange={() => setPositions(POSITION_KEYS.filter((k) => (k === p ? !held : positions.includes(k))))} />
                    {POSITIONS[p].label}
                  </label>
                  {held && (
                    <span className="flex items-center gap-2 text-xs text-muted">
                      <input inputMode="numeric" maxLength={5} placeholder="Target" aria-label={`Target ${POSITIONS[p].label}`}
                        aria-invalid={submitted && goals[p] !== '' && !isValidTarget(goals[p]) ? true : undefined}
                        className="field w-20 text-right" value={goals[p]} onChange={(e) => setGoals({ ...goals, [p]: e.target.value.trim() })} />
                      <span className="w-15">{POSITIONS[p].unit}</span>
                    </span>
                  )}
                </div>
              )
            })}
          </div>
          <p className={`mt-1.5 text-xs ${err('positions') || err('goals') ? 'text-bad' : 'text-muted'}`}>
            {err('positions') ?? err('goals') ?? (employee?.positions.some((p) => !positions.includes(p))
              ? 'Riwayat jabatan yang dilepas tetap tersimpan. Targetnya untuk bulan-bulan berikutnya dihapus.'
              : 'Boleh pilih keduanya. KPI setiap jabatan dihitung terpisah.')}
          </p>
        </fieldset>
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
                  <div className="basis-72">
                    {e.positions.map((p) => {
                      const target = data.targets.get(seatKey(e.id, p))
                      return (
                        <p key={p}>
                          {POSITIONS[p].label} <span className="text-xs text-muted">{target ? `${target} ${POSITIONS[p].unit}/bulan` : 'target belum diatur'}</span>
                        </p>
                      )
                    })}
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
        <EmployeeForm employee={dialog.employee} targets={data?.targets} onClose={close} onDone={() => done('Data karyawan disimpan')} />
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
