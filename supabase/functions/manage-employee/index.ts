// Pengelolaan akun karyawan. Berjalan di server Supabase, bukan di browser,
// karena membuat akun, mengganti email, dan reset password butuh secret key.
// Secret key dibaca dari environment yang disediakan Supabase secara otomatis.
import { createClient } from 'npm:@supabase/supabase-js@2'

const url = Deno.env.get('SUPABASE_URL')!
const admin = createClient(url, secretKey(), { auth: { persistSession: false, autoRefreshToken: false } })

// Opsional: batasi asal pemanggil, mis. https://namaanda.github.io
const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') || '*'
const cors = {
  'Access-Control-Allow-Origin': allowedOrigin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

class AppError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message)
  }
}

function secretKey(): string {
  const named = Deno.env.get('SUPABASE_SECRET_KEYS')
  if (named) {
    const keys = JSON.parse(named) as Record<string, string>
    const key = keys.default ?? Object.values(keys)[0]
    if (key) return key
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
}

function str(value: unknown, label: string, min: number, max: number): string {
  const s = typeof value === 'string' ? value.trim() : ''
  if (s.length < min || s.length > max) throw new AppError(`${label} harus ${min} sampai ${max} karakter.`)
  return s
}

function email(value: unknown): string {
  const s = str(value, 'Email', 5, 254).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new AppError('Format email tidak valid.')
  return s
}

function password(value: unknown): string {
  if (typeof value !== 'string' || value.length < 8 || value.length > 72) {
    throw new AppError('Password harus 8 sampai 72 karakter.')
  }
  return value
}

function authError(e: { message: string; code?: string }): AppError {
  if (e.code === 'email_exists' || /already.*registered/i.test(e.message)) {
    return new AppError('Email sudah dipakai akun lain.', 409)
  }
  if (e.code === 'weak_password') return new AppError('Password terlalu lemah. Gunakan kombinasi yang lebih panjang.')
  console.error(e)
  return new AppError('Akun gagal diproses oleh server autentikasi. Coba lagi.', 500)
}

async function requireDirector(req: Request) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) throw new AppError('Silakan login.', 401)
  const { data, error } = await admin.auth.getUser(token)
  if (error || !data.user) throw new AppError('Sesi login tidak valid. Silakan login ulang.', 401)
  const { data: me } = await admin.from('profiles').select('role, is_active').eq('id', data.user.id).maybeSingle()
  if (me?.role !== 'director' || !me.is_active) throw new AppError('Hanya direktur yang dapat mengelola akun.', 403)
}

// Fungsi ini hanya boleh menyentuh akun karyawan, bukan akun direktur.
async function requireEmployee(id: unknown): Promise<string> {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) throw new AppError('ID karyawan tidak valid.')
  const { data } = await admin.from('profiles').select('role').eq('id', id).maybeSingle()
  if (data?.role !== 'employee') throw new AppError('Karyawan tidak ditemukan.', 404)
  return id
}

async function create(body: Record<string, unknown>) {
  const full_name = str(body.full_name, 'Nama', 2, 100)
  const mail = email(body.email)
  const pass = password(body.password)
  const positions = ['designer', 'social_media_admin'].filter((p) => Array.isArray(body.positions) && body.positions.includes(p))
  if (!positions.length) throw new AppError('Pilih minimal satu jabatan.')

  const { data, error } = await admin.auth.admin.createUser({ email: mail, password: pass, email_confirm: true })
  if (error) throw authError(error)

  const id = data.user.id
  const { error: profileError } = await admin
    .from('profiles')
    .insert({ id, full_name, email: mail, role: 'employee', positions })
  if (profileError) {
    // Jangan tinggalkan akun login tanpa profil.
    await admin.auth.admin.deleteUser(id)
    console.error(profileError)
    throw new AppError('Profil karyawan gagal dibuat. Tidak ada akun yang tersimpan.', 500)
  }
  return { id }
}

async function updateEmail(body: Record<string, unknown>) {
  const id = await requireEmployee(body.id)
  const mail = email(body.email)
  const { error } = await admin.auth.admin.updateUserById(id, { email: mail, email_confirm: true })
  if (error) throw authError(error)
  const { error: profileError } = await admin.from('profiles').update({ email: mail }).eq('id', id)
  if (profileError) {
    console.error(profileError)
    throw new AppError('Email login sudah berubah, tetapi profil gagal diperbarui. Simpan sekali lagi.', 500)
  }
  return { id }
}

async function resetPassword(body: Record<string, unknown>) {
  const id = await requireEmployee(body.id)
  const { error } = await admin.auth.admin.updateUserById(id, { password: password(body.password) })
  if (error) throw authError(error)
  return { id }
}

async function remove(body: Record<string, unknown>) {
  const id = await requireEmployee(body.id)
  for (const table of ['design_entries', 'social_media_entries']) {
    const { count, error } = await admin.from(table).select('id', { count: 'exact', head: true }).eq('employee_id', id)
    if (error) throw new AppError('Riwayat kerja gagal diperiksa. Coba lagi.', 500)
    if (count) {
      throw new AppError('Karyawan ini sudah punya riwayat pekerjaan. Nonaktifkan akunnya supaya data KPI tetap tersimpan.', 409)
    }
  }
  const { error } = await admin.auth.admin.deleteUser(id)
  if (error) throw authError(error)
  return { id }
}

const actions: Record<string, (body: Record<string, unknown>) => Promise<unknown>> = {
  create,
  update_email: updateEmail,
  reset_password: resetPassword,
  delete: remove,
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
  try {
    if (req.method !== 'POST') throw new AppError('Metode tidak didukung.', 405)
    await requireDirector(req)
    const body = await req.json().catch(() => null)
    const action = body && Object.hasOwn(actions, body.action) ? actions[body.action] : null
    if (!action) throw new AppError('Aksi tidak dikenal.')
    return reply(await action(body))
  } catch (e) {
    if (e instanceof AppError) return reply({ error: e.message }, e.status)
    console.error(e)
    return reply({ error: 'Terjadi kesalahan di server. Coba lagi.' }, 500)
  }
})
