import { formatDate, periodLabel, periodState, type Period } from './dates'
import { computeKpi, STATUS_LABEL } from './kpi'
import { POSITIONS, type Entry, type KpiRow, type Position } from './types'

export type Cell = string | number | null

export interface Report {
  position: Position
  header: string[]
  rows: Cell[][]
}

const round = (n: number | null) => (n === null ? null : Math.round(n * 100) / 100)

/** Satu baris per aktivitas. Karyawan tanpa aktivitas tetap muncul satu baris. */
export function buildReport(position: Position, period: Period, kpis: KpiRow[], entries: Entry[]): Report {
  const social = position === 'social_media_admin'
  const cfg = POSITIONS[position]
  const byEmployee = new Map<string, Entry[]>()
  for (const e of entries) {
    const list = byEmployee.get(e.employee_id)
    if (list) list.push(e)
    else byEmployee.set(e.employee_id, [e])
  }

  const rows = kpis
    .filter((k) => k.position === position)
    .flatMap((k): Cell[][] => {
      const kpi = computeKpi(k.total, k.target, periodState(period))
      const tail: Cell[] = [k.target, k.total, round(kpi.percent)]
      const list = [...(byEmployee.get(k.employee_id) ?? [])].sort((a, b) => a.date.localeCompare(b.date))
      if (!list.length) return [[k.full_name, null, null, null, null, ...tail]]
      return list.map((e) => [k.full_name, e.title, cfg.types[e.type] ?? e.type, formatDate(e.date), e.description, ...tail])
    })

  return {
    position,
    header: social
      ? ['Nama Karyawan', 'Judul Konten', 'Jenis Konten', 'Tanggal Posting', 'Keterangan', 'Target Posting', 'Total Posting', 'Pencapaian (%)']
      : ['Nama Karyawan', 'Judul Konten', 'Jenis Pekerjaan', 'Tanggal Selesai', 'Keterangan', 'Target KPI', 'Total Pekerjaan', 'Pencapaian (%)'],
    rows,
  }
}

export function buildSummary(period: Period, kpis: KpiRow[]): { header: string[]; rows: Cell[][] } {
  return {
    header: ['Nama Karyawan', 'Jabatan', 'Target', 'Realisasi', 'Sisa', 'Pencapaian (%)', 'Status'],
    rows: kpis.map((k) => {
      const kpi = computeKpi(k.total, k.target, periodState(period))
      return [k.full_name, POSITIONS[k.position].label, k.target, k.total, kpi.remaining, round(kpi.percent), STATUS_LABEL[kpi.status]]
    }),
  }
}

/** Teks yang diawali = + - @ bisa dijalankan Excel sebagai rumus, jadi dinetralkan. */
const safeText = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s)

/** Pemisah titik koma dan desimal koma, sesuai Excel dengan pengaturan Indonesia. */
export function toCsv(header: string[], rows: Cell[][]): string {
  const cell = (v: Cell) => {
    if (v === null) return ''
    if (typeof v === 'number') return String(v).replace('.', ',')
    const s = safeText(v)
    return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
  }
  return '\uFEFF' + [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n')
}

export function downloadCsv(name: string, header: string[], rows: Cell[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(header, rows)], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function downloadExcel(name: string, period: Period, kpis: KpiRow[], reports: Report[]) {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const sheet = (title: string, header: string[], rows: Cell[][]) => ({
    sheet: title,
    stickyRowsCount: 1,
    columns: header.map((h, i) => ({
      width: Math.min(45, Math.max(h.length, ...rows.map((r) => String(r[i] ?? '').length)) + 3),
    })),
    data: [
      header.map((value) => ({ value, fontWeight: 'bold' as const, backgroundColor: '#14264a', textColor: '#ffffff' })),
      ...rows.map((r) => r.map((v) => (v === null ? null : typeof v === 'number' ? { value: v, type: Number } : { value: v, type: String }))),
    ],
  })
  const summary = buildSummary(period, kpis)
  await writeExcelFile([
    sheet('Ringkasan', summary.header, summary.rows),
    ...reports.map((r) => sheet(POSITIONS[r.position].label, r.header, r.rows)),
  ]).toFile(name)
}

export const reportFileName = (period: Period, part: string, ext: string) =>
  `Laporan KPI ${part} ${periodLabel(period)}.${ext}`.replace(/\s+/g, ' ')
