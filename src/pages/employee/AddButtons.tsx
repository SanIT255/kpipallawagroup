import { Plus } from 'lucide-react'
import { Button } from '../../components/ui'
import { POSITIONS, type Position } from '../../lib/types'

/** Satu tombol tambah untuk setiap jabatan yang dipegang. */
export function AddButtons({ positions, onAdd }: { positions: Position[]; onAdd: (p: Position) => void }) {
  return positions.map((p) => (
    <Button key={p} onClick={() => onAdd(p)} className="max-sm:w-full"><Plus aria-hidden /> {POSITIONS[p].addLabel}</Button>
  ))
}
