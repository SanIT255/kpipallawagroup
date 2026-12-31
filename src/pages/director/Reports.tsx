import { Download, FileSpreadsheet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { PeriodPicker, usePeriod } from '../../components/PeriodPicker'
import { Alert, Button, Card, Empty, Field, LoadError, Loading, PageHeader, useToast } from '../../components/ui'
import { getEntries, getKpi } from '../../lib/api'
import { periodLabel } from '../../lib/dates'
import { buildReport, downloadCsv, downloadExcel, reportFileName, type Cell } from '../../lib/report'
import { POSITIONS, type Position } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'

const PREVIEW = 50
const show = (v: Cell) => (v === null ? '–' : typeof v === 'number' ? v.toLocaleString('id-ID') : v)

export default function Reports() {
  const [period, setPeriod] = usePeriod()
  const [position, setPosition] = useState<Position | ''>('')
  const [employee, setEmployee] = useState('')
  const [busy, setBusy] = useState(false)
  const [exportError, setExportError] = useState('')
  const toast = useToast()

  const { data, error, loading, reload } = useAsync(async () => {
    const [kpis, designer, social] = await Promise.all([
      getKpi(period.year, period.month),
      getEntries('designer', period),
      getEntries('social_media_admin', period),
    ])
    return { kpis, entries: { designer, social_media_admin: social } }
  }, [period.year, period.month])

  const people = [...new Map((data?.kpis ?? []).filter((k) => !position || k.position === position).map((k) => [k.employee_id, k])).values()]
  const selected = people.some((k) => k.employee_id === employee) ? employee : ''

  const { kpis, reports } = useMemo(() => {
    if (!data) return { kpis: [], reports: [] }
    const kpis = data.kpis.filter((k) => (!position || k.position === position) && (!selected || k.employee_id === selected))
    return {
      kpis,
      reports: (['designer', 'social_media_admin'] as const)
        .map((p) => buildReport(p, period, kpis, data.entries[p]))
        .filter((r) => r.rows.length),
    }
  }, [data, position, selected])

  const who = selected ? people.find((k) => k.employee_id === selected)!.full_name : position ? POSITIONS[position].label : 'Tim'

  async function excel() {
    setBusy(true)
    setExportError('')
    try {
      await downloadExcel(reportFileName(period, who, 'xlsx'), period, kpis, reports)
      toast('Laporan Excel diunduh')
    } catch {
      setExportError('File Excel gagal dibuat. Muat ulang halaman, atau unduh versi CSV.')
    }
    setBusy(false)
  }

  return (
    <>
      <PageHeader title="Laporan" subtitle={`Laporan KPI ${periodLabel(period)}`}>
        <Button onClick={excel} busy={busy} disabled={!reports.length || loading}><FileSpreadsheet aria-hidden /> Unduh Excel</Button>
      </PageHeader>
      <div className="mb-4 grid gap-3 sm:grid-cols-[auto_1fr_1fr]">
        <div><p className="mb-1.5 font-semibold">Periode</p><PeriodPicker value={period} onChange={setPeriod} /></div>
        <Field label="Jabatan">
          {(p) => (
            <select {...p} className="field" value={position} onChange={(e) => setPosition(e.target.value as Position | '')}>
              <option value="">Semua jabatan</option>
              {Object.entries(POSITIONS).map(([v, c]) => <option key={v} value={v}>{c.label}</option>)}
            </select>
          )}
        </Field>
        <Field label="Karyawan">
          {(p) => (
            <select {...p} className="field" value={selected} onChange={(e) => setEmployee(e.target.value)}>
              <option value="">Semua karyawan</option>
              {people.map((k) => <option key={k.employee_id} value={k.employee_id}>{k.full_name}</option>)}
            </select>
          )}
        </Field>
      </div>
      {exportError && <div className="mb-4"><Alert>{exportError}</Alert></div>}

      {error ? <LoadError message={error} retry={reload} /> : !data ? <Loading /> : !reports.length ? (
        <Card flush><Empty title={`Belum ada data di ${periodLabel(period)}`} /></Card>
      ) : (
        <div className={`space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {reports.map((r) => {
            const label = POSITIONS[r.position].label
            return (
              <Card key={r.position} flush title={`Laporan ${label}`}
                action={
                  <Button variant="secondary" disabled={loading}
                    onClick={() => {
                      setExportError('')
                      downloadCsv(reportFileName(period, selected ? who : label, 'csv'), r.header, r.rows).then(
                        () => toast('Laporan CSV diunduh'),
                        () => setExportError('File CSV gagal diunduh. Coba lagi.'),
                      )
                    }}>
                    <Download aria-hidden /> CSV
                  </Button>
                }>
                <div className="overflow-x-auto border-t border-line" tabIndex={0} role="region" aria-label={`Pratinjau laporan ${label}`}>
                  <table className="w-full">
                    <thead className="border-b border-line">
                      <tr>{r.header.map((h, i) => <th key={h} className={`th first:pl-5 ${i > 4 ? 'text-right' : ''}`}>{h}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {r.rows.slice(0, PREVIEW).map((row, i) => (
                        <tr key={i}>
                          {row.map((c, j) => (
                            <td key={j} className={`px-4 py-2.5 first:pl-5 ${j > 4 ? 'text-right tabular-nums' : j === 1 || j === 4 ? 'min-w-40' : 'whitespace-nowrap'}`}>{show(c)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {r.rows.length > PREVIEW && <p className="border-t border-line px-5 py-3 text-muted">Pratinjau {PREVIEW} dari {r.rows.length} baris. File unduhan berisi semuanya.</p>}
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}
