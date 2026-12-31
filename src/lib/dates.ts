export const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]
export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

export interface Period {
  year: number
  month: number
}

/** Tanggal hari ini (WIB) sebagai YYYY-MM-DD, sama dengan private.today() di database. */
export function today(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now)
}

export function periodOf(isoDate: string): Period {
  return { year: Number(isoDate.slice(0, 4)), month: Number(isoDate.slice(5, 7)) }
}

export const samePeriod = (a: Period, b: Period) => a.year === b.year && a.month === b.month
export const periodLabel = (p: Period) => `${MONTHS[p.month - 1]} ${p.year}`

export function shiftPeriod(p: Period, by: number): Period {
  const n = p.year * 12 + (p.month - 1) + by
  return { year: Math.floor(n / 12), month: (n % 12) + 1 }
}

/** Awal bulan (inklusif) dan awal bulan berikutnya (eksklusif). */
export function periodRange(p: Period): { from: string; to: string } {
  const iso = (x: Period) => `${x.year}-${String(x.month).padStart(2, '0')}-01`
  return { from: iso(p), to: iso(shiftPeriod(p, 1)) }
}

/** 2026-12-02 menjadi 02-12-2026. */
export const formatDate = (iso: string) => iso.split('-').reverse().join('-')

export type PeriodState = 'past' | 'current' | 'future'

export function periodState(p: Period, todayIso = today()): PeriodState {
  const t = periodOf(todayIso)
  const diff = p.year * 12 + p.month - (t.year * 12 + t.month)
  return diff < 0 ? 'past' : diff > 0 ? 'future' : 'current'
}

/** Bagian bulan yang sudah berjalan, 0 sampai 1. */
export function monthElapsed(todayIso = today()): number {
  const { year, month } = periodOf(todayIso)
  return Number(todayIso.slice(8)) / new Date(Date.UTC(year, month, 0)).getUTCDate()
}
