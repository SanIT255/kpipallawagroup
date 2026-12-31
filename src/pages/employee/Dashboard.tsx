import { Plus } from 'lucide-react'
import { Link } from 'react-router'
import { EntryTable } from '../../components/EntryTable'
import { KpiPanel } from '../../components/KpiPanel'
import { PeriodPicker } from '../../components/PeriodPicker'
import { Button, Card, Empty, LoadError, Loading, PageHeader } from '../../components/ui'
import { periodLabel } from '../../lib/dates'
import { POSITIONS } from '../../lib/types'
import { useMyWork } from './useMyWork'

const RECENT = 5

export function MyDashboard() {
  const { me, position, period, setPeriod, work, dialogs, add, edit, remove } = useMyWork()
  const { data, error } = work
  return (
    <>
      <PageHeader title={me.full_name} subtitle={`${POSITIONS[data?.row.position ?? position].label}, ${periodLabel(period)}`}>
        <PeriodPicker value={period} onChange={setPeriod} />
        <Button onClick={add} className="max-sm:w-full"><Plus aria-hidden /> {POSITIONS[position].addLabel}</Button>
      </PageHeader>
      {error ? <LoadError message={error} retry={work.reload} /> : !data ? <Loading /> : (
        <div className={`space-y-4 transition-opacity ${work.loading ? 'opacity-60' : ''}`}>
          <KpiPanel row={data.row} period={period} />
          <Card
            flush
            title={POSITIONS[data.row.position].historyLabel}
            action={data.entries.length > RECENT && (
              <Link className="font-semibold text-brand hover:underline" to={`/saya/riwayat?bulan=${period.month}&tahun=${period.year}`}>
                Lihat semua ({data.entries.length})
              </Link>
            )}
          >
            {data.entries.length ? (
              <EntryTable position={data.row.position} entries={data.entries.slice(0, RECENT)} onEdit={edit(data.row.position)} onDelete={remove(data.row.position)} />
            ) : (
              <Empty title={`Belum ada ${POSITIONS[data.row.position].unit} di ${periodLabel(period)}`}>
                Tekan {POSITIONS[position].addLabel} setiap kali satu {POSITIONS[position].unit} selesai.
              </Empty>
            )}
          </Card>
        </div>
      )}
      {dialogs}
    </>
  )
}
