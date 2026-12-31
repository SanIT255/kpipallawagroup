import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { EntryTable } from '../../components/EntryTable'
import { KpiPanel } from '../../components/KpiPanel'
import { PeriodPicker, usePeriod } from '../../components/PeriodPicker'
import { Card, Empty, LoadError, Loading, PageHeader } from '../../components/ui'
import { getEntries, getKpi, getProfile } from '../../lib/api'
import { periodLabel } from '../../lib/dates'
import { emptyKpi, POSITIONS, positionsLabel } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'

export default function EmployeeDetail() {
  const { id = '' } = useParams()
  const [period, setPeriod] = usePeriod()
  const { data, error, loading, reload } = useAsync(async () => {
    const [profile, kpis] = await Promise.all([getProfile(id), getKpi(period.year, period.month)])
    if (profile?.role !== 'employee') return null
    const own = kpis.filter((r) => r.employee_id === id)
    const rows = own.length ? own : profile.positions.map((p) => emptyKpi(profile, p, period.month))
    const work = await Promise.all(rows.map(async (row) => ({ row, entries: await getEntries(row.position, period, id) })))
    return { profile, work }
  }, [id, period.year, period.month])

  return (
    <>
      <Link to={`/direktur?bulan=${period.month}&tahun=${period.year}`} className="mb-3 inline-flex items-center gap-1.5 py-1 font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Dashboard
      </Link>
      {error ? <LoadError message={error} retry={reload} /> : data === undefined ? <Loading /> : data === null ? <Empty title="Karyawan tidak ditemukan" /> : (
        <>
          <PageHeader title={data.profile.full_name} subtitle={`${positionsLabel(data.profile.positions)}, ${data.profile.email}${data.profile.is_active ? '' : ' (nonaktif)'}`}>
            <PeriodPicker value={period} onChange={setPeriod} />
          </PageHeader>
          <div className={`space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`}>
            <div className={`grid items-start gap-4 ${data.work.length > 1 ? 'lg:grid-cols-2' : ''}`}>
              {data.work.map(({ row }) => <KpiPanel key={row.position} row={row} period={period} />)}
            </div>
            {data.work.map(({ row: { position }, entries }) => (
              <Card key={position} flush title={`${POSITIONS[position].historyLabel} (${entries.length})`}>
                {entries.length
                  ? <EntryTable position={position} entries={entries} />
                  : <Empty title={`Belum ada ${POSITIONS[position].unit} di ${periodLabel(period)}`} />}
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  )
}
