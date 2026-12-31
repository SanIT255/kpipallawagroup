export type Role = 'director' | 'employee'
export type Position = 'designer' | 'social_media_admin'

export interface Profile {
  id: string
  full_name: string
  email: string
  role: Role
  /** Kosong untuk direktur. Karyawan punya satu atau dua jabatan. */
  positions: Position[]
  is_active: boolean
  created_at: string
}

export type Employee = Profile & { role: 'employee' }

/** Satu baris dari fungsi database kpi_monthly: per karyawan, per jabatan, per bulan. */
export interface KpiRow {
  employee_id: string
  full_name: string
  position: Position
  is_active: boolean
  month: number
  target: number | null
  total: number
  breakdown: Record<string, number>
}

/** Bentuk seragam untuk design_entries dan social_media_entries. */
export interface Entry {
  id: string
  employee_id: string
  title: string
  type: string
  date: string
  description: string | null
}

export interface EntryInput {
  title: string
  type: string
  date: string
  description: string
}

interface PositionConfig {
  label: string
  table: 'design_entries' | 'social_media_entries'
  dateColumn: 'completion_date' | 'posting_date'
  dateLabel: string
  typeLabel: string
  /** Sebutan untuk satu aktivitas: "pekerjaan" atau "posting". */
  unit: string
  addLabel: string
  editLabel: string
  historyLabel: string
  types: Record<string, string>
}

export const POSITIONS: Record<Position, PositionConfig> = {
  designer: {
    label: 'Designer',
    table: 'design_entries',
    dateColumn: 'completion_date',
    dateLabel: 'Tanggal Selesai',
    typeLabel: 'Jenis Konten',
    unit: 'pekerjaan',
    addLabel: 'Tambah Pekerjaan',
    editLabel: 'Edit Pekerjaan',
    historyLabel: 'Riwayat Pekerjaan',
    types: { design: 'Design', video: 'Video' },
  },
  social_media_admin: {
    label: 'Admin Media Sosial',
    table: 'social_media_entries',
    dateColumn: 'posting_date',
    dateLabel: 'Tanggal Posting',
    typeLabel: 'Jenis Konten',
    unit: 'posting',
    addLabel: 'Tambah Posting',
    editLabel: 'Edit Posting',
    historyLabel: 'Riwayat Posting',
    types: { feed: 'Feed', carousel: 'Carousel', reels: 'Reels', story: 'Story', video: 'Video', other: 'Lainnya' },
  },
}

export const POSITION_KEYS = Object.keys(POSITIONS) as Position[]

export const positionsLabel = (list: Position[]) => list.map((p) => POSITIONS[p].label).join(' dan ')

/** Kunci untuk data per karyawan per jabatan. */
export type SeatKey = `${string}:${Position}`
export const seatKey = (employeeId: string, position: Position): SeatKey => `${employeeId}:${position}`

export const emptyKpi = (p: Profile, position: Position, month: number): KpiRow => ({
  employee_id: p.id, full_name: p.full_name, position, is_active: p.is_active, month, target: null, total: 0, breakdown: {},
})
