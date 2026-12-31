import { EntryTable } from '../../components/EntryTable'
import { PeriodPicker } from '../../components/PeriodPicker'
import { Card, Empty, LoadError, Loading, PageHeader } from '../../components/ui'
import { periodLabel } from '../../lib/dates'
import { POSITIONS } from '../../lib/types'
import { AddButtons } from './AddButtons'
import { useMyWork } from './useMyWork'

export function MyHistory() {
  const { me, period, setPeriod, work, dialogs, add, edit, remove } = useMyWork()
  const { data, error } = work
  const only = me.positions.length === 1 ? POSITIONS[me.positions[0]!] : null
  const counts = data?.map(({ row, entries }) => `${entries.length} ${POSITIONS[row.position].unit}`).join(' dan ')
  return (
    <>
      <PageHeader title={only?.historyLabel ?? 'Riwayat'} subtitle={counts ? `${counts} di ${periodLabel(period)}` : periodLabel(period)}>
        <PeriodPicker value={period} onChange={setPeriod} />
        <AddButtons positions={me.positions} onAdd={add} />
      </PageHeader>
      {error ? <LoadError message={error} retry={work.reload} /> : !data ? <Loading /> : (
        <div className={`space-y-4 transition-opacity ${work.loading ? 'opacity-60' : ''}`}>
          {data.map(({ row: { position }, entries }) => (
            <Card key={position} flush title={`${POSITIONS[position].historyLabel} (${entries.length})`}>
              {entries.length
                ? <EntryTable position={position} entries={entries} onEdit={edit(position)} onDelete={remove(position)} />
                : <Empty title={`Belum ada ${POSITIONS[position].unit} di ${periodLabel(period)}`}>Pilih bulan lain untuk melihat riwayat sebelumnya.</Empty>}
            </Card>
          ))}
        </div>
      )}
      {dialogs}
    </>
  )
}
