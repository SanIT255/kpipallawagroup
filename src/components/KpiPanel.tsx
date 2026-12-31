import { monthElapsed, periodState, type Period } from '../lib/dates'
import { computeKpi, formatNumber, formatPercent } from '../lib/kpi'
import { POSITIONS, type KpiRow } from '../lib/types'
import { ProgressBar, StatusBadge } from './ui'

/** Ringkasan KPI satu karyawan untuk satu bulan. Dipakai karyawan dan direktur. */
export function KpiPanel({ row, period }: { row: KpiRow; period: Period }) {
  const cfg = POSITIONS[row.position]
  const state = periodState(period)
  const kpi = computeKpi(row.total, row.target, state)
  const pace = state === 'current' && kpi.target && kpi.status === 'progress' ? monthElapsed() : undefined
  const designer = row.position === 'designer'

  const facts: [string, string][] = [
    [designer ? 'Target KPI' : 'Target posting', kpi.target ? formatNumber(kpi.target) : 'Belum diatur'],
    [designer ? 'Total pekerjaan' : 'Total posting', formatNumber(kpi.total)],
    kpi.over > 0
      ? ['Lebih dari target', `+${formatNumber(kpi.over)}`]
      : ['Sisa target', kpi.remaining === null ? '–' : formatNumber(kpi.remaining)],
  ]

  return (
    <section className="rounded-xl border border-line bg-white">
      <div className="p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-muted">KPI {cfg.label}</p>
            <p className="mt-1 text-4xl font-bold tracking-tight sm:text-5xl">{formatPercent(kpi.percent)}</p>
          </div>
          <StatusBadge status={kpi.status} />
        </div>
        <div className="mt-5">
          <ProgressBar percent={kpi.percent} status={kpi.status} pace={pace} large />
        </div>
        {pace !== undefined && (
          <p className="mt-3 flex items-center gap-2 text-xs text-muted">
            <span aria-hidden className="h-3 w-0.5 rounded bg-navy" />
            Garis menandai hari ini: {Math.round(pace * 100)}% bulan sudah berjalan
          </p>
        )}
        {kpi.status === 'unset' && (
          <p className="mt-3 text-xs text-muted">Direktur belum mengatur target bulan ini. {designer ? 'Pekerjaan' : 'Posting'} tetap tercatat.</p>
        )}
      </div>
      <dl className="grid grid-cols-3 divide-x divide-line border-t border-line">
        {facts.map(([label, value]) => (
          <div key={label} className="px-3 py-3 sm:px-6 sm:py-4">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className={`mt-0.5 font-bold ${value.length > 8 ? 'text-sm' : 'text-lg sm:text-xl'}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <dl className="flex flex-wrap gap-x-6 gap-y-2 border-t border-line px-4 py-3 sm:px-6">
        {Object.entries(cfg.types).map(([type, label]) => (
          <div key={type} className="flex items-baseline gap-1.5">
            <dt className="text-muted">{label}{designer ? ' selesai' : ''}</dt>
            <dd className="font-bold">{formatNumber(row.breakdown[type] ?? 0)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
