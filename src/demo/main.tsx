import { StrictMode, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '../App'
import '../index.css'
import { onChange, resetDemo, revision, store } from './store'

const SAMPLES = ['direktur', 'herni', 'budi']

/** Penanda demo. Daftar akun contoh hanya muncul sebelum login. */
function DemoBar() {
  useSyncExternalStore(onChange, () => revision)
  return (
    <div className="bg-warn-soft px-4 py-2 text-xs text-warn">
      {store.userId ? (
        <p className="text-center font-semibold">Demo dengan data contoh</p>
      ) : (
        <details className="mx-auto max-w-md">
          <summary className="cursor-pointer py-1 text-center font-semibold">Demo: lihat akun contoh untuk login</summary>
          <table className="mt-2 w-full text-left text-ink">
            <thead><tr><th className="py-1 font-semibold">Email</th><th className="py-1 font-semibold">Password</th></tr></thead>
            <tbody>
              {SAMPLES.map((id) => (
                <tr key={id} className="border-t border-warn/20">
                  <td className="py-1.5 select-all">{id}@contoh.id</td><td className="py-1.5 select-all">{id}2026</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2">Jangan memakai password asli Anda di demo ini.</p>
          <button type="button" onClick={resetDemo} className="mt-1 h-9 font-semibold underline">Kembalikan data awal</button>
        </details>
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><DemoBar /><App /></StrictMode>)
