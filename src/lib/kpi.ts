import type { PeriodState } from './dates'

export type KpiStatus = 'unset' | 'progress' | 'missed' | 'achieved' | 'exceeded'

export const STATUS_LABEL: Record<KpiStatus, string> = {
  unset: 'Target Belum Diatur',
  progress: 'Proses',
  missed: 'Belum Tercapai',
  achieved: 'Tercapai',
  exceeded: 'Melebihi Target',
}

export interface Kpi {
  target: number | null
  total: number
  /** null kalau target belum diatur, supaya tidak pernah membagi dengan nol. */
  percent: number | null
  remaining: number | null
  over: number
  status: KpiStatus
}

/**
 * Persentase = total / target x 100. Sisa = target - total.
 * Di bawah 100% berstatus "Proses" selama bulannya masih berjalan,
 * dan "Belum Tercapai" setelah bulannya berakhir.
 */
export function computeKpi(total: number, target: number | null, state: PeriodState): Kpi {
  if (!target) return { target: null, total, percent: null, remaining: null, over: 0, status: 'unset' }
  return {
    target,
    total,
    percent: (total / target) * 100,
    remaining: Math.max(0, target - total),
    over: Math.max(0, total - target),
    status: total > target ? 'exceeded' : total === target ? 'achieved' : state === 'past' ? 'missed' : 'progress',
  }
}

/** Rata-rata persentase sebenarnya dari karyawan yang targetnya sudah diatur. */
export function averagePercent(items: Kpi[]): number | null {
  const values = items.flatMap((k) => (k.percent === null ? [] : [k.percent]))
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
}

const percentFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
export const formatPercent = (p: number | null) => (p === null ? '–' : `${percentFormat.format(p)}%`)
export const formatNumber = (n: number) => n.toLocaleString('id-ID')

/** Sama dengan constraint target_value di database. */
export const isValidTarget = (s: string) => /^\d{1,5}$/.test(s) && Number(s) >= 1 && Number(s) <= 10000
