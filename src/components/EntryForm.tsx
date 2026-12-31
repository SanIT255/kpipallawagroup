import { useState } from 'react'
import { errorMessage, saveEntry } from '../lib/api'
import { today } from '../lib/dates'
import { POSITIONS, type Entry, type EntryInput, type Position } from '../lib/types'
import { Alert, Button, Field, Modal } from './ui'

export function EntryForm({ position, entry, onClose, onSaved }: {
  position: Position; entry?: Entry; onClose: () => void; onSaved: (input: EntryInput) => void
}) {
  const cfg = POSITIONS[position]
  const [input, setInput] = useState<EntryInput>({
    title: entry?.title ?? '',
    type: entry?.type ?? Object.keys(cfg.types)[0]!,
    date: entry?.date ?? today(),
    description: entry?.description ?? '',
  })
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (patch: Partial<EntryInput>) => setInput((v) => ({ ...v, ...patch }))

  const titleError = input.title.trim() ? undefined : 'Isi judul konten.'
  const dateError = !input.date
    ? 'Isi tanggal.'
    : input.date > today()
      ? 'Tanggal tidak boleh melebihi hari ini.'
      : input.date < '2020-01-01'
        ? 'Periksa tahunnya.'
        : undefined

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    if (titleError || dateError || busy) return
    setBusy(true)
    setError('')
    try {
      await saveEntry(position, input, entry?.id)
      onSaved(input)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  const title = (
    <Field key="title" label="Judul Konten" error={submitted ? titleError : undefined}>
      {(p) => <input {...p} className="field" maxLength={200} value={input.title} onChange={(e) => set({ title: e.target.value })} />}
    </Field>
  )
  const type = (
    <Field key="type" label="Jenis Konten">
      {(p) => (
        <select {...p} className="field" value={input.type} onChange={(e) => set({ type: e.target.value })}>
          {Object.entries(cfg.types).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      )}
    </Field>
  )
  const date = (
    <Field key="date" label={position === 'designer' ? 'Tanggal Selesai Pengerjaan' : 'Tanggal Posting'} error={submitted ? dateError : undefined}>
      {(p) => <input {...p} type="date" className="field" max={today()} value={input.date} onChange={(e) => set({ date: e.target.value })} />}
    </Field>
  )

  return (
    <Modal title={entry ? cfg.editLabel : cfg.addLabel} onClose={onClose} locked={busy}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {position === 'designer' ? [title, type, date] : [date, title, type]}
        <Field label="Keterangan" optional>
          {(p) => (
            <textarea {...p} className="field" rows={3} maxLength={1000} value={input.description}
              placeholder={position === 'designer' ? 'Contoh: Feed Instagram' : 'Contoh: Instagram'}
              onChange={(e) => set({ description: e.target.value })} />
          )}
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Batal</Button>
          <Button type="submit" busy={busy}>Simpan</Button>
        </div>
      </form>
    </Modal>
  )
}
