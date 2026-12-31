import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { EntryTable } from '../../components/EntryTable'
import { KpiPanel } from '../../components/KpiPanel'
import { PeriodPicker, usePeriod } from '../../components/PeriodPicker'
import { Card, Empty, LoadError, Loading, PageHeader } from '../../components/ui'
import { getEntries, getKpi, getProfile } from '../../lib/api'
import { periodLabel } from '../../lib/dates'
import { otherPosition, POSITIONS } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'

export default function EmployeeDetail() {
  const { id = '' } = useParams()
  const [period, setPeriod] = usePeriod()
  const { data, error, loading, reload } = useAsync(async () => {
    const [profile, rows] = await Promise.all([getProfile(id), getKpi(period.year, period.month)])
    if (!profile?.position) return null
    const row = rows.find((r) => r.employee_id === id) ?? {
      employee_id: id, full_name: profile.full_name, position: profile.position, is_active: profile.is_active,
      month: period.month, target: null, total: 0, other_total: 0, breakdown: {},
    }
    const other = otherPosition(row.position)
    const [entries, otherEntries] = await Promise.all([
      getEntries(row.position, period, id),
      row.other_total ? getEntries(other, period, id) : [],
    ])
    return { profile, row, other, entries, otherEntries }
  }, [id, period.year, period.month])

  return (
    <>
      <Link to={`/direktur?bulan=${period.month}&tahun=${period.year}`} className="mb-3 inline-flex items-center gap-1.5 py-1 font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Dashboard
      </Link>
      {error ? <LoadError message={error} retry={reload} /> : data === undefined ? <Loading /> : data === null ? <Empty title="Karyawan tidak ditemukan" /> : (
        <>
          <PageHeader title={data.profile.full_name} subtitle={`${POSITIONS[data.row.position].label}, ${data.profile.email}${data.profile.is_active ? '' : ' (nonaktif)'}`}>
            <PeriodPicker value={period} onChange={setPeriod} />
          </PageHeader>
          <div className={`space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`}>
            <KpiPanel row={data.row} period={period} />
            <Card flush title={`${POSITIONS[data.row.position].historyLabel} (${data.entries.length})`}>
              {data.entries.length
                ? <EntryTable position={data.row.position} entries={data.entries} />
                : <Empty title={`Belum ada ${POSITIONS[data.row.position].unit} di ${periodLabel(period)}`} />}
            </Card>
            {data.otherEntries.length > 0 && (
              <Card flush title={`Sebagai ${POSITIONS[data.other].label} (tidak dihitung di KPI bulan ini)`}>
                <EntryTable position={data.other} entries={data.otherEntries} />
              </Card>
            )}
          </div>
        </>
      )}
    </>
  )
}
