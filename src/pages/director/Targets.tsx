import { Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PeriodPicker, usePeriod } from '../../components/PeriodPicker'
import { Alert, Button, Card, Empty, LoadError, Loading, PageHeader, useToast } from '../../components/ui'
import { errorMessage, getEmployees, getTargets, saveTargets } from '../../lib/api'
import { periodLabel, shiftPeriod } from '../../lib/dates'
import { isValidTarget } from '../../lib/kpi'
import { POSITIONS, seatKey } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'

export default function Targets() {
  const [period, setPeriod] = usePeriod()
  const previous = shiftPeriod(period, -1)
  const toast = useToast()
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const { data, loading, reload, error: loadError } = useAsync(async () => {
    const [employees, targets, before] = await Promise.all([getEmployees(), getTargets(period), getTargets(previous)])
    const seats = employees
      .filter((e) => e.is_active)
      .flatMap((e) => e.positions.map((position) => ({ key: seatKey(e.id, position), employeeId: e.id, name: e.full_name, position })))
    return { seats, targets, before }
  }, [period.year, period.month])

  useEffect(() => {
    setError('')
    setDraft(Object.fromEntries((data?.seats ?? []).map((s) => [s.key, String(data?.targets.get(s.key) ?? '')])))
  }, [data])

  const changed = (data?.seats ?? []).filter((s) => (draft[s.key] ?? '') !== String(data?.targets.get(s.key) ?? ''))
  const invalid = changed.filter((s) => draft[s.key] && !isValidTarget(draft[s.key]!))
  const copyable = (data?.seats ?? []).filter((s) => !draft[s.key] && data?.before.has(s.key))

  async function save() {
    if (invalid.length) return setError('Target harus berupa angka bulat 1 sampai 10.000. Kosongkan untuk menghapus target.')
    setBusy(true)
    setError('')
    try {
      await saveTargets(period, changed.map(({ key, employeeId, position }) => ({ employeeId, position, value: draft[key] ? Number(draft[key]) : null })))
      toast(`Target ${periodLabel(period)} disimpan`)
      await reload()
    } catch (e) {
      setError(errorMessage(e))
    }
    setBusy(false)
  }

  return (
    <>
      <PageHeader title="Target KPI" subtitle="Target berlaku per karyawan, per jabatan, per bulan.">
        <PeriodPicker value={period} onChange={setPeriod} />
      </PageHeader>
      {loadError ? <LoadError message={loadError} retry={reload} /> : !data ? <Loading /> : (
        <Card
          flush
          title={periodLabel(period)}
          action={
            <Button variant="secondary" disabled={!copyable.length || loading}
              onClick={() => setDraft((d) => ({ ...d, ...Object.fromEntries(copyable.map((s) => [s.key, String(data.before.get(s.key))])) }))}>
              <Copy aria-hidden /> Salin dari {periodLabel(previous)}
            </Button>
          }
        >
          {!data.seats.length ? <Empty title="Belum ada karyawan aktif" /> : (
            <form noValidate onSubmit={(e) => { e.preventDefault(); void save() }}>
              <ul className={`divide-y divide-line border-y border-line ${loading ? 'opacity-60' : ''}`}>
                {data.seats.map((s) => {
                  const value = draft[s.key] ?? ''
                  return (
                    <li key={s.key} className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5">
                      <div className="min-w-0">
                        <p className="font-semibold wrap-anywhere">{s.name}</p>
                        <p className="text-xs text-muted">{POSITIONS[s.position].label}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <input
                          type="text" inputMode="numeric" maxLength={5} disabled={loading || busy}
                          aria-label={`Target ${s.name}, ${POSITIONS[s.position].label}`} aria-invalid={value !== '' && !isValidTarget(value) ? true : undefined}
                          placeholder="–" className="field w-20 text-right tabular-nums" value={value}
                          onChange={(ev) => {
                            setError('')
                            setDraft((d) => ({ ...d, [s.key]: ev.target.value.trim() }))
                          }}
                        />
                        <span className="w-18 text-xs text-muted">{POSITIONS[s.position].unit}</span>
                      </div>
                    </li>
                  )
                })}
              </ul>
              <div className="flex flex-wrap items-center justify-end gap-3 px-4 py-4 sm:px-5">
                {error ? <Alert>{error}</Alert> : <p className="text-muted">{changed.length ? `${changed.length} perubahan belum disimpan` : 'Semua perubahan tersimpan'}</p>}
                <Button type="submit" busy={busy} disabled={!changed.length || loading}>Simpan target</Button>
              </div>
            </form>
          )}
        </Card>
      )}
    </>
  )
}
