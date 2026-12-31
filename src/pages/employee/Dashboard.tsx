import { Lock } from 'lucide-react'
import { Link } from 'react-router'
import { EntryTable } from '../../components/EntryTable'
import { KpiPanel } from '../../components/KpiPanel'
import { PeriodPicker } from '../../components/PeriodPicker'
import { Card, Empty, LoadError, Loading, PageHeader } from '../../components/ui'
import { periodLabel } from '../../lib/dates'
import { POSITIONS, positionsLabel } from '../../lib/types'
import { AddButtons } from './AddButtons'
import { useMyWork } from './useMyWork'

const RECENT = 5

export function MyDashboard() {
  const { me, period, setPeriod, work, dialogs, add, edit, remove } = useMyWork()
  const { data, error } = work
  return (
    <>
      <PageHeader title={me.full_name} subtitle={`${positionsLabel(me.positions)}, ${periodLabel(period)}`}>
        <PeriodPicker value={period} onChange={setPeriod} />
        <AddButtons positions={me.positions} onAdd={add} />
      </PageHeader>
      {error ? <LoadError message={error} retry={work.reload} /> : !data ? <Loading /> : (
        <div className={`space-y-4 transition-opacity ${work.loading ? 'opacity-60' : ''}`}>
          <div className={`grid items-start gap-4 ${data.length > 1 ? 'lg:grid-cols-2' : ''}`}>
            {data.map(({ row }) => <KpiPanel key={row.position} row={row} period={period} />)}
          </div>
          <p className="flex items-center gap-2 text-xs text-muted">
            <Lock className="size-3.5 shrink-0" aria-hidden /> Hanya Anda dan direktur yang bisa melihat data ini.
          </p>
          {data.map(({ row: { position }, entries }) => {
            const cfg = POSITIONS[position]
            return (
              <Card
                key={position}
                flush
                title={cfg.historyLabel}
                action={entries.length > RECENT && (
                  <Link className="font-semibold text-brand hover:underline" to={`/saya/riwayat?bulan=${period.month}&tahun=${period.year}`}>
                    Lihat semua ({entries.length})
                  </Link>
                )}
              >
                {entries.length ? (
                  <EntryTable position={position} entries={entries.slice(0, RECENT)} onEdit={edit(position)} onDelete={remove(position)} />
                ) : (
                  <Empty title={`Belum ada ${cfg.unit} di ${periodLabel(period)}`}>
                    {me.positions.includes(position) && `Tekan ${cfg.addLabel} setiap kali satu ${cfg.unit} selesai.`}
                  </Empty>
                )}
              </Card>
            )
          })}
        </div>
      )}
      {dialogs}
    </>
  )
}
