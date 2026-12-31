import { useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { MONTHS, MONTHS_SHORT } from '../lib/dates'
import { formatNumber } from '../lib/kpi'
import { Button, Card } from './ui'

export interface Series {
  key: string
  label: string
  color: string
}

const axis = { fontSize: 12, fill: 'var(--color-muted)' }
const tooltip = {
  contentStyle: { borderRadius: 8, border: '1px solid var(--color-line)', fontSize: 12, padding: '8px 10px' },
  labelStyle: { fontWeight: 600, marginBottom: 2 },
  itemStyle: { color: 'var(--color-ink)', padding: 0 },
  cursor: { fill: 'var(--color-canvas)' },
}

function ChartCard({ title, table, legend, empty, children }: {
  title: string; table: ReactNode; legend?: Series[]; empty: boolean; children: ReactNode
}) {
  const [asTable, setAsTable] = useState(false)
  return (
    <Card
      title={title}
      action={
        <Button variant="ghost" className="-my-2 -mr-2 px-2 text-xs" aria-pressed={asTable} onClick={() => setAsTable(!asTable)}>
          {asTable ? 'Lihat grafik' : 'Lihat tabel'}
        </Button>
      }
    >
      {legend && !asTable && (
        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {legend.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span aria-hidden className="size-2.5 rounded-sm" style={{ background: s.color }} /> {s.label}
            </li>
          ))}
        </ul>
      )}
      {asTable ? table : empty ? <p className="flex h-56 items-center justify-center text-muted">Belum ada data</p> : <div className="h-56">{children}</div>}
    </Card>
  )
}

/** Batang berkelompok per bulan. `data` berisi 12 bulan. */
export function MonthlyChart({ title, data, series }: { title: string; data: Record<string, number>[]; series: Series[] }) {
  const rows = data.map((d, i) => ({ ...d, name: MONTHS_SHORT[i]! }) as Record<string, number | string>)
  const empty = data.every((d) => series.every((s) => !d[s.key]))
  return (
    <ChartCard
      title={title}
      legend={series}
      empty={empty}
      table={
        <table className="w-full">
          <thead className="border-b border-line">
            <tr><th className="th pl-0">Bulan</th>{series.map((s) => <th key={s.key} className="th text-right">{s.label}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.map((d, i) => (
              <tr key={i}>
                <td className="py-1.5">{MONTHS[i]}</td>
                {series.map((s) => <td key={s.key} className="px-4 py-1.5 text-right tabular-nums">{formatNumber(d[s.key] ?? 0)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} barGap={2} margin={{ top: 4, right: 0, bottom: 0, left: -20 }}>
          <CartesianGrid vertical={false} stroke="var(--color-line)" />
          <XAxis dataKey="name" interval="equidistantPreserveStart" tick={axis} tickLine={false} axisLine={{ stroke: 'var(--color-line)' }} />
          <YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} />
          <Tooltip {...tooltip} />
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

/** Batang mendatar per kategori, dengan angka langsung di ujung batang. */
export function CategoryChart({ title, data, color }: { title: string; data: { name: string; value: number }[]; color: string }) {
  return (
    <ChartCard
      title={title}
      empty={data.every((d) => !d.value)}
      table={
        <table className="w-full">
          <thead className="border-b border-line"><tr><th className="th pl-0">Jenis</th><th className="th text-right">Jumlah</th></tr></thead>
          <tbody className="divide-y divide-line">
            {data.map((d) => <tr key={d.name}><td className="py-1.5">{d.name}</td><td className="px-4 py-1.5 text-right tabular-nums">{formatNumber(d.value)}</td></tr>)}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 32, bottom: 0, left: 0 }}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis type="category" dataKey="name" width={70} tick={axis} tickLine={false} axisLine={false} />
          <Tooltip {...tooltip} />
          <Bar dataKey="value" name="Posting" fill={color} radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false}>
            <LabelList dataKey="value" position="right" fontSize={12} fontWeight={600} fill="var(--color-ink)" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
