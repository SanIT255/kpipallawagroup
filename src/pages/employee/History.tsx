import { Plus } from 'lucide-react'
import { EntryTable } from '../../components/EntryTable'
import { PeriodPicker } from '../../components/PeriodPicker'
import { Button, Card, Empty, LoadError, Loading, PageHeader } from '../../components/ui'
import { periodLabel } from '../../lib/dates'
import { otherPosition, POSITIONS } from '../../lib/types'
import { useMyWork } from './useMyWork'

export function MyHistory() {
  const { position, period, setPeriod, work, dialogs, add, edit, remove } = useMyWork()
  const { data, error } = work
  const shown = data?.row.position ?? position
  const other = otherPosition(shown)
  return (
    <>
      <PageHeader title={POSITIONS[shown].historyLabel} subtitle={data ? `${data.entries.length} ${POSITIONS[shown].unit} di ${periodLabel(period)}` : periodLabel(period)}>
        <PeriodPicker value={period} onChange={setPeriod} />
        <Button onClick={add} className="max-sm:w-full"><Plus aria-hidden /> {POSITIONS[position].addLabel}</Button>
      </PageHeader>
      {error ? <LoadError message={error} retry={work.reload} /> : !data ? <Loading /> : (
        <div className={`space-y-4 transition-opacity ${work.loading ? 'opacity-60' : ''}`}>
          <Card flush>
            {data.entries.length
              ? <div className="-mt-px overflow-hidden rounded-xl"><EntryTable position={shown} entries={data.entries} onEdit={edit(shown)} onDelete={remove(shown)} /></div>
              : <Empty title={`Belum ada ${POSITIONS[shown].unit} di ${periodLabel(period)}`}>Pilih bulan lain untuk melihat riwayat sebelumnya.</Empty>}
          </Card>
          {data.otherEntries.length > 0 && (
            <Card flush title={`Sebagai ${POSITIONS[other].label} (tidak dihitung di KPI bulan ini)`}>
              <EntryTable position={other} entries={data.otherEntries} onEdit={edit(other)} onDelete={remove(other)} />
            </Card>
          )}
        </div>
      )}
      {dialogs}
    </>
  )
}
