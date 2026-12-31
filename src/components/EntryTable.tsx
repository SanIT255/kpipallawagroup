import { Pencil, Trash2 } from 'lucide-react'
import { formatDate } from '../lib/dates'
import { POSITIONS, type Entry, type Position } from '../lib/types'
import { IconButton } from './ui'

function TypeTag({ children }: { children: string }) {
  return <span className="inline-block rounded-md bg-navy-soft px-2 py-0.5 text-xs font-semibold text-navy">{children}</span>
}

/** Tabel di layar lebar, daftar kartu di ponsel. */
export function EntryTable({ position, entries, onEdit, onDelete }: {
  position: Position; entries: Entry[]; onEdit?: (e: Entry) => void; onDelete?: (e: Entry) => void
}) {
  const cfg = POSITIONS[position]
  const editable = Boolean(onEdit && onDelete)
  const actions = (e: Entry) => (
    <div className="flex justify-end">
      <IconButton label={`Edit ${e.title}`} onClick={() => onEdit?.(e)}><Pencil /></IconButton>
      <IconButton label={`Hapus ${e.title}`} onClick={() => onDelete?.(e)} className="hover:text-bad"><Trash2 /></IconButton>
    </div>
  )
  return (
    <>
      <table className="hidden w-full border-t border-line md:table">
        <thead className="border-b border-line">
          <tr>
            <th className="th pl-5">{cfg.dateLabel}</th>
            <th className="th">Judul Konten</th>
            <th className="th">{cfg.typeLabel}</th>
            <th className="th">Keterangan</th>
            {editable && <th className="th"><span className="sr-only">Aksi</span></th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {entries.map((e) => (
            <tr key={e.id}>
              <td className="td pl-5 whitespace-nowrap text-muted tabular-nums">{formatDate(e.date)}</td>
              <td className="td font-semibold wrap-anywhere">{e.title}</td>
              <td className="td"><TypeTag>{cfg.types[e.type] ?? e.type}</TypeTag></td>
              <td className="td text-muted wrap-anywhere whitespace-pre-line">{e.description || '–'}</td>
              {editable && <td className="py-1.5 pr-3">{actions(e)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-y divide-line border-t border-line md:hidden">
        {entries.map((e) => (
          <li key={e.id} className="flex items-start gap-2 py-3 pr-2 pl-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold wrap-anywhere">{e.title}</p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                <TypeTag>{cfg.types[e.type] ?? e.type}</TypeTag> <span className="tabular-nums">{formatDate(e.date)}</span>
              </p>
              {e.description && <p className="mt-1.5 text-muted wrap-anywhere whitespace-pre-line">{e.description}</p>}
            </div>
            {editable && actions(e)}
          </li>
        ))}
      </ul>
    </>
  )
}
