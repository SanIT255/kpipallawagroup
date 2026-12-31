import { describe, expect, it } from 'vitest'
import { monthElapsed, periodRange, periodState, shiftPeriod, today } from './dates'
import { averagePercent, computeKpi, formatPercent } from './kpi'
import { buildReport, toCsv } from './report'
import type { KpiRow } from './types'

describe('perhitungan KPI', () => {
  it('sesuai contoh Designer: 4 dari 12', () => {
    const k = computeKpi(4, 12, 'current')
    expect(k.remaining).toBe(8)
    expect(formatPercent(k.percent)).toBe('33,33%')
    expect(k.status).toBe('progress')
  })
  it('sesuai contoh Admin Media Sosial: 4 dari 20', () => {
    const k = computeKpi(4, 20, 'current')
    expect(k.remaining).toBe(16)
    expect(formatPercent(k.percent)).toBe('20%')
  })
  it('status tercapai, melebihi, dan belum tercapai', () => {
    expect(computeKpi(12, 12, 'current').status).toBe('achieved')
    expect(computeKpi(15, 12, 'current')).toMatchObject({ status: 'exceeded', percent: 125, remaining: 0, over: 3 })
    expect(computeKpi(11, 12, 'past').status).toBe('missed')
  })
  it('target kosong atau nol tidak membagi dengan nol', () => {
    for (const t of [null, 0]) expect(computeKpi(5, t, 'current')).toMatchObject({ status: 'unset', percent: null })
    expect(formatPercent(null)).toBe('–')
  })
  it('rata-rata mengabaikan karyawan tanpa target', () => {
    expect(averagePercent([computeKpi(6, 12, 'current'), computeKpi(20, 20, 'current'), computeKpi(3, null, 'current')])).toBe(75)
    expect(averagePercent([])).toBeNull()
  })
})

describe('tanggal', () => {
  it('memakai WIB, bukan UTC', () => {
    expect(today(new Date('2026-11-30T17:30:00Z'))).toBe('2026-12-01')
  })
  it('pergantian tahun', () => {
    expect(periodRange({ year: 2026, month: 12 })).toEqual({ from: '2026-12-01', to: '2027-01-01' })
    expect(shiftPeriod({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 })
    expect(periodState({ year: 2026, month: 12 }, '2027-01-01')).toBe('past')
    expect(monthElapsed('2026-02-14')).toBe(0.5)
  })
})

describe('laporan', () => {
  const row = (o: Partial<KpiRow>): KpiRow => ({
    employee_id: 'a', full_name: 'Herni', position: 'designer', is_active: true, month: 12,
    target: 12, total: 1, breakdown: {}, ...o,
  })
  it('karyawan tanpa pekerjaan tetap muncul dan dua jabatan orang yang sama tidak tercampur', () => {
    const r = buildReport('designer', { year: 2026, month: 12 },
      [row({}), row({ employee_id: 'b', full_name: 'Andi', total: 0 }), row({ position: 'social_media_admin', target: 20, total: 0 })],
      [{ id: '1', employee_id: 'a', title: 'Promo', type: 'design', date: '2026-12-02', description: null }])
    expect(r.rows).toEqual([
      ['Herni', 'Promo', 'Design', '02-12-2026', null, 12, 1, 8.33],
      ['Andi', null, null, null, null, 12, 0, 0],
    ])
  })
  it('CSV aman dari rumus dan tanda pemisah', () => {
    expect(toCsv(['a'], [['=1+1'], ['x;"y"'], [8.33]])).toBe('\uFEFFa\r\n\'=1+1\r\n"x;""y"""\r\n8,33')
  })
})
