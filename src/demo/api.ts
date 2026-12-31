// Padanan demo untuk lib/api.ts, dengan aturan yang sama seperti di database.
import { periodRange, periodState, samePeriod, today, type Period } from '../lib/dates'
import { POSITION_KEYS, POSITIONS, seatKey, type Employee, type Entry, type EntryInput, type KpiRow, type Position, type Profile, type SeatKey } from '../lib/types'
import type { TargetChange } from '../lib/api'
import { persist, store } from './store'

export const errorMessage = (e: unknown) => (e as Error).message || 'Terjadi kesalahan. Coba lagi.'

const me = () => store.profiles.find((p) => p.id === store.userId)
const isDirector = () => me()?.role === 'director'
const requireDirector = () => {
  if (!isDirector()) throw new Error('Anda tidak punya akses untuk tindakan ini.')
}
const employee = (id: string) => store.profiles.find((p) => p.id === id && p.role === 'employee') as Employee | undefined
const inPeriod = (p: Period) => {
  const { from, to } = periodRange(p)
  return (e: Entry) => e.date >= from && e.date < to
}

export async function getProfile(id: string): Promise<Profile | null> {
  return structuredClone(store.profiles.find((p) => p.id === id && (isDirector() || p.id === store.userId)) ?? null)
}

export async function getKpi(year: number, month: number | null = null): Promise<KpiRow[]> {
  const months = month ? [month] : Array.from({ length: 12 }, (_, i) => i + 1)
  const people = await getEmployees()
  return people.flatMap((p) =>
    months.flatMap((m): KpiRow[] => {
      const period = { year, month: m }
      const seats = POSITION_KEYS.map((position) => {
        const list = store.entries[position].filter((e) => e.employee_id === p.id && inPeriod(period)(e))
        const target = store.targets.find((t) => t.employee_id === p.id && t.position === position && samePeriod(t, period))?.value ?? null
        return { position, list, target, hasData: Boolean(target || list.length) }
      })
      const anyData = seats.some((s) => s.hasData)
      const joined = p.is_active && p.created_at.slice(0, 10) < periodRange(period).to
      const notPast = periodState(period) !== 'past'
      return seats
        .filter((s) => s.hasData || (joined && p.positions.includes(s.position) && (notPast || !anyData)))
        .map(({ position, list, target }) => ({
          employee_id: p.id, full_name: p.full_name, position, is_active: p.is_active, month: m, target, total: list.length,
          breakdown: Object.fromEntries(Object.keys(POSITIONS[position].types).map((t) => [t, list.filter((e) => e.type === t).length])),
        }))
    }),
  )
}

export async function getEntries(position: Position, period: Period, employeeId?: string): Promise<Entry[]> {
  const id = isDirector() ? employeeId : store.userId
  return structuredClone(
    store.entries[position]
      .filter((e) => (!id || e.employee_id === id) && inPeriod(period)(e))
      .sort((a, b) => b.date.localeCompare(a.date)),
  )
}

export async function saveEntry(position: Position, input: EntryInput, id?: string) {
  const values = { title: input.title.trim(), type: input.type, date: input.date, description: input.description.trim() || null }
  if (id) {
    const entry = store.entries[position].find((e) => e.id === id && e.employee_id === store.userId)
    if (!entry) throw new Error('Data ini sudah tidak ada. Muat ulang halaman.')
    Object.assign(entry, values)
  } else {
    store.entries[position].unshift({ id: newId(), employee_id: store.userId!, ...values })
  }
  persist()
}

export async function deleteEntry(position: Position, id: string) {
  store.entries[position] = store.entries[position].filter((e) => e.id !== id || e.employee_id !== store.userId)
  persist()
}

export async function getEmployees(): Promise<Employee[]> {
  return structuredClone(store.profiles.filter((p) => p.role === 'employee' && (isDirector() || p.id === store.userId)) as Employee[])
    .sort((a, b) => a.full_name.localeCompare(b.full_name, 'id'))
}

export async function getTargets(p: Period): Promise<Map<SeatKey, number>> {
  return new Map(
    store.targets
      .filter((t) => samePeriod(t, p) && (isDirector() || t.employee_id === store.userId))
      .map((t) => [seatKey(t.employee_id, t.position), t.value]),
  )
}

export async function saveTargets(p: Period, changes: TargetChange[]) {
  requireDirector()
  for (const { employeeId, position, value } of changes) {
    store.targets = store.targets.filter((t) => !(t.employee_id === employeeId && t.position === position && samePeriod(t, p)))
    if (value !== null) store.targets.push({ employee_id: employeeId, year: p.year, month: p.month, value, position })
  }
  persist()
}

export async function updateEmployee(id: string, values: Partial<Pick<Employee, 'full_name' | 'positions' | 'is_active'>>) {
  requireDirector()
  const p = employee(id)
  if (!p) throw new Error('Karyawan tidak ditemukan.')
  Object.assign(p, values)
  store.targets = store.targets.filter((t) => {
    if (t.employee_id !== id || p.positions.includes(t.position)) return true
    const state = periodState(t)
    return state === 'past' || (state === 'current' && store.entries[t.position].some((e) => e.employee_id === id && inPeriod(t)(e)))
  })
  persist()
}

type AccountAction =
  | { action: 'create'; full_name: string; email: string; password: string; positions: Position[] }
  | { action: 'update_email'; id: string; email: string }
  | { action: 'reset_password'; id: string; password: string }
  | { action: 'delete'; id: string }

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

export async function manageAccount(body: AccountAction): Promise<{ id: string }> {
  requireDirector()
  const taken = (email: string, except?: string) => {
    if (store.profiles.some((p) => p.email === email && p.id !== except)) throw new Error('Email sudah dipakai akun lain.')
  }
  if (body.action === 'create') {
    taken(body.email)
    const id = newId()
    store.profiles.push({
      id, full_name: body.full_name, email: body.email, role: 'employee', positions: body.positions,
      is_active: true, created_at: `${today()}T00:00:00Z`,
    })
    store.passwords[id] = body.password
    persist()
    return { id }
  }
  const p = employee(body.id)
  if (!p) throw new Error('Karyawan tidak ditemukan.')
  if (body.action === 'update_email') {
    taken(body.email, p.id)
    p.email = body.email
  } else if (body.action === 'reset_password') {
    store.passwords[p.id] = body.password
  } else if (body.action === 'delete') {
    if (POSITION_KEYS.some((k) => store.entries[k].some((e) => e.employee_id === p.id))) {
      throw new Error('Karyawan ini sudah punya riwayat pekerjaan. Nonaktifkan akunnya supaya data KPI tetap tersimpan.')
    }
    store.profiles = store.profiles.filter((x) => x.id !== p.id)
    store.targets = store.targets.filter((t) => t.employee_id !== p.id)
    delete store.passwords[p.id]
  }
  persist()
  return { id: p.id }
}
