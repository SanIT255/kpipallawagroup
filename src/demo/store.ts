import { periodOf, shiftPeriod, today, type Period } from '../lib/dates'
import { type Entry, type Position, type Profile } from '../lib/types'

export interface Target extends Period {
  employee_id: string
  value: number
  position: Position
}

export interface Store {
  month: string
  userId: string | null
  profiles: Profile[]
  /** Password akun contoh. Aplikasi asli tidak pernah menyimpan password sendiri. */
  passwords: Record<string, string>
  targets: Target[]
  entries: Record<Position, Entry[]>
}

const KEY = 'kpi-demo-5'

const TITLES: Record<Position, string[]> = {
  designer: ['Promo Produk A', 'Konten Edukasi', 'Video Promo', 'Promo Akhir Tahun', 'Katalog Produk', 'Banner Website', 'Teaser Produk Baru', 'Testimoni Pelanggan', 'Kartu Ucapan', 'Infografis Layanan', 'Tutorial Singkat', 'Poster Event'],
  social_media_admin: ['Promo Produk A', 'Tips dan Edukasi', 'Behind The Scene', 'Informasi Promo', 'Testimoni Pelanggan', 'Kuis Mingguan', 'Pengenalan Tim', 'Tanya Jawab', 'Katalog Baru', 'Pengumuman Jam Buka'],
}
const NOTES: Record<Position, string[]> = {
  designer: ['Feed Instagram', 'Carousel', '', 'Reels', 'Cetak'],
  social_media_admin: ['Instagram', 'Instagram', 'TikTok', 'Facebook', ''],
}

const POST_MIX = ['feed', 'carousel', 'reels', 'story', 'feed', 'reels', 'video', 'carousel', 'feed', 'story', 'other']

// Nama, jabatan, target, realisasi bulan ini, realisasi 11 bulan sebelumnya (terlama lebih dulu).
const PEOPLE: [string, Position, number, number, number[]][] = [
  ['Herni', 'designer', 12, 8, [9, 10, 11, 12, 10, 12, 13, 11, 12, 10, 11]],
  ['Herni', 'social_media_admin', 20, 14, [0, 0, 0, 0, 0, 12, 15, 17, 18, 20, 21]],
  ['Andi', 'designer', 12, 12, [8, 9, 11, 10, 12, 12, 11, 13, 12, 14, 12]],
  ['Dimas', 'designer', 10, 11, [7, 8, 8, 10, 9, 10, 11, 10, 9, 10, 12]],
  ['Budi', 'social_media_admin', 20, 15, [14, 16, 18, 17, 20, 19, 21, 20, 18, 20, 22]],
  ['Rina', 'social_media_admin', 16, 9, [10, 12, 13, 15, 14, 16, 16, 15, 17, 16, 13]],
  ['Sari', 'social_media_admin', 0, 6, [0, 0, 0, 0, 0, 0, 0, 0, 0, 8, 10]],
]

function seed(): Store {
  const now = periodOf(today())
  const day = Number(today().slice(8))
  const first = shiftPeriod(now, -12)
  const created_at = `${first.year}-${String(first.month).padStart(2, '0')}-01T00:00:00Z`
  const store: Store = {
    month: today().slice(0, 7),
    userId: null,
    profiles: [{ id: 'direktur', full_name: 'Direktur Contoh', email: 'direktur@contoh.id', role: 'director', positions: [], is_active: true, created_at }],
    passwords: { direktur: 'direktur2026' },
    targets: [],
    entries: { designer: [], social_media_admin: [] },
  }
  PEOPLE.forEach(([name, position, target, current, past], who) => {
    const id = name.toLowerCase()
    const known = store.profiles.find((p) => p.id === id)
    if (known) known.positions.push(position)
    else store.profiles.push({ id, full_name: name, email: `${id}@contoh.id`, role: 'employee', positions: [position], is_active: true, created_at })
    store.passwords[id] = `${id}2026`
    ;[...past, current].forEach((count, i) => {
      const p = shiftPeriod(now, i - past.length)
      const last = i === past.length ? day : 28
      if (target && count) store.targets.push({ employee_id: id, ...p, value: target, position })
      for (let n = 0; n < count; n++) {
        const d = 1 + Math.floor((n * last) / count)
        const pick = n * (position === 'designer' ? 5 : 3) + who + i
        store.entries[position].push({
          id: `${id}-${position}-${i}-${n}`,
          employee_id: id,
          title: TITLES[position][pick % TITLES[position].length]!,
          type: position === 'designer' ? (pick % 3 === 2 ? 'video' : 'design') : POST_MIX[(n + who + i) % POST_MIX.length]!,
          date: `${p.year}-${String(p.month).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
          description: NOTES[position][(n + who) % 5] || null,
        })
      }
    })
  })
  return store
}

function load(): Store {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Store | null
    // Data contoh mengikuti bulan berjalan, jadi dibuat ulang saat bulan berganti.
    if (saved?.month === today().slice(0, 7)) return saved
  } catch {
    // penyimpanan browser tidak tersedia: demo tetap jalan di memori
  }
  return seed()
}

export let store = load()

type Listener = () => void
const listeners = new Set<Listener>()
/** Naik setiap kali data atau akun aktif berubah. */
export let revision = 0

export function onChange(fn: Listener) {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(store))
  } catch {
    // diabaikan, lihat load()
  }
  revision++
  listeners.forEach((fn) => fn())
}

export function setUser(id: string | null) {
  store.userId = id
  persist()
}

export function resetDemo() {
  store = seed()
  setUser(null)
}
