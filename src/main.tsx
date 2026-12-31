import { createRoot } from 'react-dom/client'
import { StrictMode } from 'react'
import { App } from './App'
import './index.css'
import { prepareAuth } from './lib/supabase'

// Hash dari link email harus selesai diproses sebelum HashRouter membacanya sebagai alamat halaman.
void prepareAuth().finally(() => {
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
})
