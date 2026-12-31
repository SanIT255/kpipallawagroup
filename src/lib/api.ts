import { FunctionsHttpError, type PostgrestError } from '@supabase/supabase-js'
import { periodRange, type Period } from './dates'
import { supabase } from './supabase'
import { POSITIONS, seatKey, type Employee, type Entry, type EntryInput, type KpiRow, type Position, type Profile, type SeatKey } from './types'

/** Ubah error teknis menjadi pesan yang bisa ditindaklanjuti pengguna. */
export function errorMessage(e: unknown): string {
  const err = e as { message?: string; code?: string }
  const message = err?.message ?? ''
  if (/fetch|network|load failed/i.test(message)) return 'Tidak bisa terhubung ke server. Periksa koneksi internet, lalu coba lagi.'
  if (err?.code === '42501') return 'Anda tidak punya akses untuk tindakan ini.'
  if (err?.code === 'PGRST301' || err?.code === 'PGRST303') return 'Sesi login berakhir. Silakan login ulang.'
  if (err?.code === '23514' && message.startsWith('new row')) return 'Isian tidak valid. Periksa kembali formulir.'
  return message || 'Terjadi kesalahan. Coba lagi.'
}

function check<T>({ data, error }: { data: T; error: PostgrestError | null }): T {
  if (error) throw error
  return data
}

const PAGE = 1000

/** Data API membatasi 1000 baris per permintaan, jadi ambil bertahap sampai habis. */
async function fetchAll<T>(
  query: (from: number, to: number) => PromiseLike<{ data: unknown; error: PostgrestError | null }>,
): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const page = (check(await query(rows.length, rows.length + PAGE - 1)) ?? []) as T[]
    rows.push(...page)
    if (page.length < PAGE) return rows
  }
}

export async function getProfile(id: string): Promise<Profile | null> {
  return check(await supabase.from('profiles').select('*').eq('id', id).maybeSingle())
}

export function getKpi(year: number, month: number | null = null): Promise<KpiRow[]> {
  return fetchAll((a, b) => supabase.rpc('kpi_monthly', { p_year: year, p_month: month }).range(a, b))
}

export async function getEntries(position: Position, period: Period, employeeId?: string): Promise<Entry[]> {
  const { table, dateColumn } = POSITIONS[position]
  const { from, to } = periodRange(period)
  const rows = await fetchAll<Record<string, string | null>>((a, b) => {
    let q = supabase.from(table).select('*').gte(dateColumn, from).lt(dateColumn, to)
    if (employeeId) q = q.eq('employee_id', employeeId)
    return q.order(dateColumn, { ascending: false }).order('created_at', { ascending: false }).order('id').range(a, b)
  })
  return rows.map((r) => ({
    id: r.id!,
    employee_id: r.employee_id!,
    title: r.content_title!,
    type: r.content_type!,
    date: r[dateColumn]!,
    description: r.description ?? null,
  }))
}

export async function saveEntry(position: Position, input: EntryInput, id?: string) {
  const { table, dateColumn } = POSITIONS[position]
  // employee_id tidak dikirim: database mengisinya dari sesi login.
  const values = {
    content_title: input.title.trim(),
    content_type: input.type,
    [dateColumn]: input.date,
    description: input.description.trim() || null,
  }
  if (!id) return check(await supabase.from(table).insert(values))
  const updated = check(await supabase.from(table).update(values).eq('id', id).select('id'))
  if (!updated?.length) throw new Error('Data ini sudah tidak ada. Muat ulang halaman.')
}

export async function deleteEntry(position: Position, id: string) {
  check(await supabase.from(POSITIONS[position].table).delete().eq('id', id))
}

export async function getEmployees(): Promise<Employee[]> {
  return fetchAll((a, b) =>
    supabase.from('profiles').select('*').eq('role', 'employee').order('full_name').order('id').range(a, b),
  )
}

export async function getTargets(p: Period): Promise<Map<SeatKey, number>> {
  const rows = await fetchAll<{ employee_id: string; position: Position; target_value: number }>((a, b) =>
    supabase.from('kpi_targets').select('employee_id, position, target_value')
      .eq('target_year', p.year).eq('target_month', p.month).order('employee_id').order('position').range(a, b),
  )
  return new Map(rows.map((r) => [seatKey(r.employee_id, r.position), r.target_value]))
}

export interface TargetChange {
  employeeId: string
  position: Position
  /** null menghapus target. */
  value: number | null
}

export async function saveTargets(p: Period, changes: TargetChange[]) {
  const upserts = changes.flatMap(({ employeeId, position, value }) =>
    value === null ? [] : [{ employee_id: employeeId, position, target_year: p.year, target_month: p.month, target_value: value }],
  )
  if (upserts.length) {
    check(await supabase.from('kpi_targets').upsert(upserts, { onConflict: 'employee_id,target_year,target_month,position' }))
  }
  for (const position of new Set(changes.map((c) => c.position))) {
    const ids = changes.filter((c) => c.position === position && c.value === null).map((c) => c.employeeId)
    if (!ids.length) continue
    check(
      await supabase.from('kpi_targets').delete()
        .eq('target_year', p.year).eq('target_month', p.month).eq('position', position).in('employee_id', ids),
    )
  }
}

export async function updateEmployee(id: string, values: Partial<Pick<Employee, 'full_name' | 'positions' | 'is_active'>>) {
  check(await supabase.from('profiles').update(values).eq('id', id))
}

type AccountAction =
  | { action: 'create'; full_name: string; email: string; password: string; positions: Position[] }
  | { action: 'update_email'; id: string; email: string }
  | { action: 'reset_password'; id: string; password: string }
  | { action: 'delete'; id: string }

/** Operasi akun lewat Edge Function, karena butuh secret key yang tidak boleh ada di browser. */
export async function manageAccount(body: AccountAction): Promise<{ id: string }> {
  const { data, error } = await supabase.functions.invoke('manage-employee', { body })
  if (error instanceof FunctionsHttpError) {
    const res = error.context as Response
    if (res.status === 404 && !res.headers.get('content-type')?.includes('json')) {
      throw new Error('Edge Function manage-employee belum di-deploy. Lihat README.')
    }
    const detail = await res.json().catch(() => null)
    throw new Error(detail?.error ?? detail?.message ?? 'Akun gagal diproses. Coba lagi.')
  }
  if (error) throw new Error('Layanan akun tidak bisa dihubungi. Pastikan Edge Function manage-employee sudah di-deploy.')
  return data
}
