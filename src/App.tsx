import { lazy, Suspense, useState, type ReactNode } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router'
import { AuthProvider, signOut, useAuth } from './auth/AuthContext'
import { Layout } from './components/Layout'
import { Button, Loading, ToastProvider } from './components/ui'
import { AppRouter } from './lib/router'
import { isConfigured, openedFromRecoveryLink } from './lib/supabase'
import type { Role } from './lib/types'
import { Account, NewPasswordScreen } from './pages/Account'
import { Login } from './pages/Login'
import { MyDashboard } from './pages/employee/Dashboard'
import { MyHistory } from './pages/employee/History'

// Halaman direktur dimuat terpisah, jadi karyawan tidak mengunduh pustaka grafik.
const Dashboard = lazy(() => import('./pages/director/Dashboard'))
const Employees = lazy(() => import('./pages/director/Employees'))
const EmployeeDetail = lazy(() => import('./pages/director/EmployeeDetail'))
const Targets = lazy(() => import('./pages/director/Targets'))
const Reports = lazy(() => import('./pages/director/Reports'))

function Notice({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-3 p-6">
      <h1 className="text-xl font-bold">{title}</h1>
      <div className="text-muted">{children}</div>
      {action}
    </main>
  )
}

const homeOf = (role: Role) => (role === 'director' ? '/direktur' : '/saya')

/** Kenyamanan navigasi saja. Data tetap dijaga Row Level Security di database. */
function Only({ role }: { role: Role }) {
  const auth = useAuth()
  if (auth.status !== 'ready') return null
  return auth.profile.role === role ? <Outlet /> : <Navigate to={homeOf(auth.profile.role)} replace />
}

function Screens() {
  const auth = useAuth()
  const [recovering, setRecovering] = useState(openedFromRecoveryLink)

  if (auth.status === 'loading') return <Loading />
  if (auth.status === 'signed-out') return <Login />
  if (auth.status === 'error') {
    return (
      <Notice title="Tidak bisa terhubung" action={<Button onClick={auth.retry}>Coba lagi</Button>}>
        Server tidak merespons. Periksa koneksi internet Anda.
      </Notice>
    )
  }
  if (auth.status === 'no-access') {
    return (
      <Notice title={auth.reason === 'inactive' ? 'Akun dinonaktifkan' : 'Akun belum terdaftar'} action={<Button onClick={signOut}>Keluar</Button>}>
        {auth.reason === 'inactive'
          ? 'Akun ini sudah tidak aktif. Hubungi direktur kalau Anda perlu mengaksesnya kembali.'
          : 'Login berhasil, tetapi akun ini belum punya profil karyawan. Hubungi direktur.'}
      </Notice>
    )
  }
  if (recovering) return <NewPasswordScreen onDone={() => setRecovering(false)} />

  const home = homeOf(auth.profile.role)
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route element={<Only role="director" />}>
            <Route path="/direktur" element={<Dashboard />} />
            <Route path="/direktur/karyawan" element={<Employees />} />
            <Route path="/direktur/karyawan/:id" element={<EmployeeDetail />} />
            <Route path="/direktur/target" element={<Targets />} />
            <Route path="/direktur/laporan" element={<Reports />} />
          </Route>
          <Route element={<Only role="employee" />}>
            <Route path="/saya" element={<MyDashboard />} />
            <Route path="/saya/riwayat" element={<MyHistory />} />
          </Route>
          <Route path="/akun" element={<Account />} />
          <Route path="*" element={<Navigate to={home} replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}

export function App() {
  if (!isConfigured) {
    return (
      <Notice title="Supabase belum dikonfigurasi">
        Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> di <code>.env.local</code>, atau di
        Variables pada GitHub Actions, lalu jalankan ulang. Panduannya ada di README.
      </Notice>
    )
  }
  return (
    <AppRouter>
      <ToastProvider>
        <AuthProvider>
          <Screens />
        </AuthProvider>
      </ToastProvider>
    </AppRouter>
  )
}
