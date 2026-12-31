import { Gauge, Palette, Search, Send, Target, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { CategoryChart, MonthlyChart } from '../../components/charts'
import { PeriodPicker, usePeriod } from '../../components/PeriodPicker'
import { Alert, Card, Empty, LoadError, Loading, PageHeader, ProgressBar, StatCard, StatusBadge } from '../../components/ui'
import { getKpi } from '../../lib/api'
import { periodLabel, periodState } from '../../lib/dates'
import { averagePercent, computeKpi, formatNumber, formatPercent } from '../../lib/kpi'
import { POSITIONS, type Position } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

export default function Dashboard() {
  const [period, setPeriod] = usePeriod()
  const [position, setPosition] = useState<Position | ''>('')
  const [search, setSearch] = useState('')
  const year = useAsync(() => getKpi(period.year), [period.year])

  const view = useMemo(() => {
    const all = (year.data ?? []).filter((r) => !position || r.position === position)
    const rows = all
      .filter((r) => r.month === period.month)
      .map((r) => ({ ...r, kpi: computeKpi(r.total, r.target, periodState(period)) }))
    const total = (p: Position) => sum(rows.filter((r) => r.position === p).map((r) => r.total))
    const byMonth = (pick: (r: (typeof all)[number]) => Record<string, number>, keys: string[]) =>
      Array.from({ length: 12 }, (_, i) => {
        const picks = all.filter((r) => r.month === i + 1).map(pick)
        return Object.fromEntries(keys.map((k) => [k, sum(picks.map((x) => x[k] ?? 0))]))
      })
    return {
      rows,
      unset: rows.filter((r) => r.is_active && r.kpi.status === 'unset').length,
      active: new Set(rows.filter((r) => r.is_active).map((r) => r.employee_id)).size,
      designer: total('designer'),
      social: total('social_media_admin'),
      target: sum(rows.map((r) => r.target ?? 0)),
      average: averagePercent(rows.map((r) => r.kpi)),
      productivity: byMonth((r) => ({ [r.position]: r.total }), ['designer', 'social_media_admin']),
      designVideo: byMonth((r) => (r.position === 'designer' ? r.breakdown : {}), ['design', 'video']),
      posts: Object.entries(POSITIONS.social_media_admin.types).map(([type, name]) => ({
        name,
        value: sum(rows.filter((r) => r.position === 'social_media_admin').map((r) => r.breakdown[type] ?? 0)),
      })),
    }
  }, [year.data, position, period.year, period.month])

  const term = search.trim().toLowerCase()
  const shown = view.rows.filter((r) => r.full_name.toLowerCase().includes(term))
  const detail = (id: string) => `/direktur/karyawan/${id}?bulan=${period.month}&tahun=${period.year}`
  const isDesign = position !== 'social_media_admin'
  const isSocial = position !== 'designer'

  return (
    <>
      <PageHeader title="Dashboard" subtitle={`Pencapaian KPI tim, ${periodLabel(period)}`}>
        <select aria-label="Filter jabatan" className="field w-auto max-sm:w-full" value={position} onChange={(e) => setPosition(e.target.value as Position | '')}>
          <option value="">Semua jabatan</option>
          {Object.entries(POSITIONS).map(([v, c]) => <option key={v} value={v}>{c.label}</option>)}
        </select>
        <PeriodPicker value={period} onChange={setPeriod} />
      </PageHeader>

      {year.error ? <LoadError message={year.error} retry={year.reload} /> : !year.data ? <Loading /> : (
        <div className={`space-y-4 transition-opacity ${year.loading ? 'opacity-60' : ''}`}>
          <div className="grid grid-cols-2 gap-3 max-md:*:last:odd:col-span-2 md:grid-cols-3 lg:grid-cols-5">
            <StatCard label="Total karyawan" value={formatNumber(view.active)} note="Akun aktif" icon={<Users aria-hidden />} />
            {isDesign && <StatCard label="Pekerjaan Designer" value={formatNumber(view.designer)} note={periodLabel(period)} icon={<Palette aria-hidden />} />}
            {isSocial && <StatCard label="Posting media sosial" value={formatNumber(view.social)} note={periodLabel(period)} icon={<Send aria-hidden />} />}
            <StatCard label="Total target KPI tim" value={formatNumber(view.target)} note="Pekerjaan dan posting" icon={<Target aria-hidden />} />
            <StatCard label="Rata-rata pencapaian" value={formatPercent(view.average)} note="Dari target yang diatur" icon={<Gauge aria-hidden />} />
          </div>

          {view.unset > 0 && (
            <Alert tone="info">
              {view.unset} target KPI belum diatur di {periodLabel(period)}.{' '}
              <Link className="font-bold underline" to={`/direktur/target?bulan=${period.month}&tahun=${period.year}`}>Atur target</Link>
            </Alert>
          )}

          <Card
            flush
            title="Monitoring karyawan"
            action={
              <div className="relative max-sm:w-full">
                <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
                <input type="search" aria-label="Cari nama karyawan" placeholder="Cari nama" className="field pl-9 sm:w-56" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            }
          >
            {!shown.length ? (
              <Empty title={term ? `Tidak ada karyawan bernama "${search.trim()}"` : 'Belum ada karyawan'}>
                {!term && <Link className="font-semibold text-brand hover:underline" to="/direktur/karyawan">Tambah karyawan pertama</Link>}
              </Empty>
            ) : (
              <>
                <table className="hidden w-full border-t border-line md:table">
                  <thead className="border-b border-line">
                    <tr>
                      <th className="th pl-5">Nama</th><th className="th">Jabatan</th><th className="th text-right">Target</th>
                      <th className="th text-right">Realisasi</th><th className="th">Pencapaian</th><th className="th">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {shown.map((r) => (
                      <tr key={`${r.employee_id}${r.position}`} className="hover:bg-canvas">
                        <td className="td pl-5">
                          <Link className="font-semibold hover:text-brand hover:underline" to={detail(r.employee_id)}>{r.full_name}</Link>
                          {!r.is_active && <span className="ml-2 text-xs text-muted">Nonaktif</span>}
                        </td>
                        <td className="td text-muted">{POSITIONS[r.position].label}</td>
                        <td className="td text-right tabular-nums">{r.target ?? '–'}</td>
                        <td className="td text-right font-semibold tabular-nums">{r.total}</td>
                        <td className="td">
                          <div className="flex items-center gap-3">
                            <div className="w-24"><ProgressBar percent={r.kpi.percent} status={r.kpi.status} /></div>
                            <span className="font-semibold tabular-nums">{formatPercent(r.kpi.percent)}</span>
                          </div>
                        </td>
                        <td className="td"><StatusBadge status={r.kpi.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <ul className="divide-y divide-line border-t border-line md:hidden">
                  {shown.map((r) => (
                    <li key={`${r.employee_id}${r.position}`}>
                      <Link to={detail(r.employee_id)} className="block p-4 active:bg-canvas">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold wrap-anywhere">{r.full_name}</p>
                            <p className="text-xs text-muted">{POSITIONS[r.position].label}{!r.is_active && ', nonaktif'}</p>
                          </div>
                          <StatusBadge status={r.kpi.status} />
                        </div>
                        <div className="mt-3"><ProgressBar percent={r.kpi.percent} status={r.kpi.status} /></div>
                        <p className="mt-2 flex justify-between text-xs text-muted">
                          <span>{r.total} dari {r.target ?? '–'} {POSITIONS[r.position].unit}</span>
                          <span className="font-bold text-ink">{formatPercent(r.kpi.percent)}</span>
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          <MonthlyChart
            title={`Produktivitas bulanan ${period.year}`}
            data={view.productivity}
            series={[
              ...(isDesign ? [{ key: 'designer', label: 'Pekerjaan Designer', color: 'var(--color-designer)' }] : []),
              ...(isSocial ? [{ key: 'social_media_admin', label: 'Posting media sosial', color: 'var(--color-social)' }] : []),
            ]}
          />
          <div className="grid gap-4 lg:grid-cols-2">
            {isDesign && (
              <MonthlyChart
                title={`Design dan Video ${period.year}`}
                data={view.designVideo}
                series={[
                  { key: 'design', label: 'Design', color: 'var(--color-designer)' },
                  { key: 'video', label: 'Video', color: 'var(--color-video)' },
                ]}
              />
            )}
            {isSocial && <CategoryChart title={`Jenis posting, ${periodLabel(period)}`} data={view.posts} color="var(--color-social)" />}
          </div>
        </div>
      )}
    </>
  )
}
