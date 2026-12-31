import { useState, type ReactNode } from 'react'
import { useProfile } from '../../auth/AuthContext'
import { EntryForm } from '../../components/EntryForm'
import { usePeriod } from '../../components/PeriodPicker'
import { ConfirmDialog, useToast } from '../../components/ui'
import { deleteEntry, errorMessage, getEntries, getKpi } from '../../lib/api'
import { formatDate, periodOf, samePeriod, type Period } from '../../lib/dates'
import { emptyKpi, POSITIONS, type Entry, type Position } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'

type Dialog = { kind: 'form'; position: Position; entry?: Entry } | { kind: 'delete'; position: Position; entry: Entry }

/** Data dan aksi pekerjaan milik pengguna yang login, satu bagian per jabatan, untuk bulan yang dipilih. */
export function useMyWork() {
  const me = useProfile()
  const toast = useToast()
  const [period, setPeriod] = usePeriod()
  const [dialog, setDialog] = useState<Dialog | null>(null)

  const work = useAsync(async () => {
    const own = await getKpi(period.year, period.month)
    const rows = own.length ? own : me.positions.map((p) => emptyKpi(me, p, period.month))
    return Promise.all(rows.map(async (row) => ({ row, entries: await getEntries(row.position, period, me.id) })))
  }, [period.year, period.month, me])

  /** Setelah menyimpan, tampilkan bulan tempat data itu dihitung. */
  const show = (target: Period) => (samePeriod(target, period) ? void work.reload() : setPeriod(target))

  let dialogs: ReactNode = null
  if (dialog?.kind === 'form') {
    dialogs = (
      <EntryForm
        position={dialog.position}
        entry={dialog.entry}
        onClose={() => setDialog(null)}
        onSaved={(input) => {
          setDialog(null)
          toast(dialog.entry ? 'Perubahan disimpan' : `${POSITIONS[dialog.position].unit === 'posting' ? 'Posting' : 'Pekerjaan'} tersimpan`)
          show(periodOf(input.date))
        }}
      />
    )
  } else if (dialog?.kind === 'delete') {
    dialogs = (
      <ConfirmDialog
        title={`Hapus ${POSITIONS[dialog.position].unit}?`}
        confirmLabel="Hapus"
        onClose={() => setDialog(null)}
        onConfirm={async () => {
          await deleteEntry(dialog.position, dialog.entry.id).catch((e) => {
            throw new Error(errorMessage(e))
          })
          setDialog(null)
          toast('Data dihapus')
          void work.reload()
        }}
      >
        <strong className="text-ink">{dialog.entry.title}</strong> ({formatDate(dialog.entry.date)}) akan dihapus permanen dan realisasi KPI berkurang satu.
      </ConfirmDialog>
    )
  }

  return {
    me, period, setPeriod, work, dialogs,
    add: (position: Position) => setDialog({ kind: 'form', position }),
    edit: (position: Position) => (entry: Entry) => setDialog({ kind: 'form', position, entry }),
    remove: (position: Position) => (entry: Entry) => setDialog({ kind: 'delete', position, entry }),
  }
}
