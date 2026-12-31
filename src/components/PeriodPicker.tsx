import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { MONTHS, periodOf, shiftPeriod, today, type Period } from '../lib/dates'
import { IconButton } from './ui'

const FIRST_YEAR = 2020

/** Periode disimpan di URL, jadi tetap sama saat halaman direfresh atau dibagikan. */
export function usePeriod(): [Period, (p: Period) => void] {
  const [params, setParams] = useSearchParams()
  const now = periodOf(today())
  const year = Number(params.get('tahun'))
  const month = Number(params.get('bulan'))
  const valid = Number.isInteger(year) && year >= FIRST_YEAR && year <= now.year + 1 && Number.isInteger(month) && month >= 1 && month <= 12
  const set = useCallback(
    (p: Period) =>
      setParams((prev) => {
        prev.set('bulan', String(p.month))
        prev.set('tahun', String(p.year))
        return prev
      }, { replace: true }),
    [setParams],
  )
  return [valid ? { year, month } : now, set]
}

export function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const last = periodOf(today()).year + 1
  const years = Array.from({ length: last - FIRST_YEAR + 1 }, (_, i) => last - i)
  const select = 'h-10 rounded-md bg-transparent px-1.5 text-base font-semibold sm:h-9 sm:text-sm'
  return (
    <div className="inline-flex items-center rounded-lg border border-line bg-white">
      <IconButton label="Bulan sebelumnya" disabled={value.year === FIRST_YEAR && value.month === 1} onClick={() => onChange(shiftPeriod(value, -1))}>
        <ChevronLeft />
      </IconButton>
      <select aria-label="Bulan" className={select} value={value.month} onChange={(e) => onChange({ ...value, month: Number(e.target.value) })}>
        {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </select>
      <select aria-label="Tahun" className={select} value={value.year} onChange={(e) => onChange({ ...value, year: Number(e.target.value) })}>
        {years.map((y) => <option key={y}>{y}</option>)}
      </select>
      <IconButton label="Bulan berikutnya" disabled={value.year === last && value.month === 12} onClick={() => onChange(shiftPeriod(value, 1))}>
        <ChevronRight />
      </IconButton>
    </div>
  )
}
