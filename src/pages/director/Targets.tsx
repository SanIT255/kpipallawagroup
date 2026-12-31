import { Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PeriodPicker, usePeriod } from '../../components/PeriodPicker'
import { Alert, Button, Card, Empty, LoadError, Loading, PageHeader, useToast } from '../../components/ui'
import { errorMessage, getEmployees, getTargets, saveTargets } from '../../lib/api'
import { periodLabel, shiftPeriod } from '../../lib/dates'
import { isValidTarget } from '../../lib/kpi'
import { POSITIONS } from '../../lib/types'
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
    return { employees: employees.filter((e) => e.is_active), targets, before }
  }, [period.year, period.month])

  useEffect(() => {
    setError('')
    setDraft(Object.fromEntries((data?.employees ?? []).map((e) => [e.id, String(data?.targets.get(e.id) ?? '')])))
  }, [data])

  const saved = (id: string) => String(data?.targets.get(id) ?? '')
  const changed = (data?.employees ?? []).filter((e) => (draft[e.id] ?? '') !== saved(e.id))
  const invalid = changed.filter((e) => draft[e.id] && !isValidTarget(draft[e.id]!))
  const copyable = (data?.employees ?? []).filter((e) => !draft[e.id] && data?.before.has(e.id))

  async function save() {
    if (invalid.length) return setError('Target harus berupa angka bulat 1 sampai 10.000. Kosongkan untuk menghapus target.')
    setBusy(true)
    setError('')
    try {
      await saveTargets(period, new Map(changed.map((e) => [e.id, draft[e.id] ? Number(draft[e.id]) : null])))
      toast(`Target ${periodLabel(period)} disimpan`)
      await reload()
    } catch (e) {
      setError(errorMessage(e))
    }
    setBusy(false)
  }

  return (
    <>
      <PageHeader title="Target KPI" subtitle="Target berlaku per karyawan, per bulan.">
        <PeriodPicker value={period} onChange={setPeriod} />
      </PageHeader>
      {loadError ? <LoadError message={loadError} retry={reload} /> : !data ? <Loading /> : (
        <Card
          flush
          title={periodLabel(period)}
          action={
            <Button variant="secondary" disabled={!copyable.length || loading}
              onClick={() => setDraft((d) => ({ ...d, ...Object.fromEntries(copyable.map((e) => [e.id, String(data.before.get(e.id))])) }))}>
              <Copy aria-hidden /> Salin dari {periodLabel(previous)}
            </Button>
          }
        >
          {!data.employees.length ? <Empty title="Belum ada karyawan aktif" /> : (
            <form noValidate onSubmit={(e) => { e.preventDefault(); void save() }}>
              <ul className={`divide-y divide-line border-y border-line ${loading ? 'opacity-60' : ''}`}>
                {data.employees.map((e) => {
                  const value = draft[e.id] ?? ''
                  return (
                    <li key={e.id} className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5">
                      <div className="min-w-0">
                        <p className="font-semibold wrap-anywhere">{e.full_name}</p>
                        <p className="text-xs text-muted">{POSITIONS[e.position].label}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <input
                          type="text" inputMode="numeric" maxLength={5} disabled={loading || busy}
                          aria-label={`Target ${e.full_name}`} aria-invalid={value !== '' && !isValidTarget(value) ? true : undefined}
                          placeholder="–" className="field w-20 text-right tabular-nums" value={value}
                          onChange={(ev) => {
                            setError('')
                            setDraft((d) => ({ ...d, [e.id]: ev.target.value.trim() }))
                          }}
                        />
                        <span className="w-18 text-xs text-muted">{POSITIONS[e.position].unit}</span>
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
