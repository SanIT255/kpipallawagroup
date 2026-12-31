import { AlertTriangle, Check, CheckCheck, CircleDashed, Inbox, Loader2, Timer, TriangleAlert, X } from 'lucide-react'
import {
  createContext, useCallback, useContext, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type ReactNode,
} from 'react'
import { STATUS_LABEL, type KpiStatus } from '../lib/kpi'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
const VARIANT: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark',
  secondary: 'border border-line bg-white text-ink hover:bg-canvas',
  ghost: 'text-muted hover:bg-navy-soft hover:text-ink',
  danger: 'bg-bad text-white hover:brightness-90',
}

export function Button({ variant = 'primary', busy, className = '', children, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      disabled={busy || props.disabled}
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-lg px-4 font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-55 sm:h-10 [&_svg]:size-4 [&_svg]:shrink-0 ${VARIANT[variant]} ${className}`}
    >
      {busy && <Loader2 className="animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

export function IconButton({ label, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={`inline-flex size-10 items-center justify-center rounded-lg text-muted transition-colors hover:bg-navy-soft hover:text-ink disabled:opacity-40 sm:size-9 [&_svg]:size-4 ${className}`}
    />
  )
}

export function Field({ label, hint, error, optional, children }: {
  label: string; hint?: string; error?: string; optional?: boolean
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode
}) {
  const id = useId()
  const note = error ?? hint
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label} {optional && <span className="font-normal text-muted">(opsional)</span>}
      </label>
      {children({ id, 'aria-describedby': note ? `${id}-note` : undefined, 'aria-invalid': error ? true : undefined })}
      {note && <p id={`${id}-note`} className={`mt-1.5 text-xs ${error ? 'text-bad' : 'text-muted'}`}>{note}</p>}
    </div>
  )
}

export function Card({ title, action, children, className = '', flush }: {
  title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; flush?: boolean
}) {
  return (
    <section className={`min-w-0 rounded-xl border border-line bg-white ${className}`}>
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pt-4 pb-3 sm:px-5">
          <h2 className="text-base font-bold">{title}</h2>
          {action}
        </header>
      )}
      <div className={flush ? '' : `px-4 pb-4 sm:px-5 sm:pb-5 ${title ? '' : 'pt-4 sm:pt-5'}`}>{children}</div>
    </section>
  )
}

export function StatCard({ label, value, note, icon }: { label: string; value: ReactNode; note?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-line bg-white p-4">
      <div className="flex items-start justify-between gap-2 text-muted [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0">
        <p className="text-xs font-semibold">{label}</p>
        {icon}
      </div>
      <p className="mt-auto pt-2 text-2xl font-bold tracking-tight">{value}</p>
      {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
    </div>
  )
}

const STATUS_STYLE: Record<KpiStatus, { badge: string; fill: string; Icon: typeof Check }> = {
  unset: { badge: 'bg-canvas text-muted', fill: 'bg-line', Icon: CircleDashed },
  progress: { badge: 'bg-warn-soft text-warn', fill: 'bg-warn-fill', Icon: Timer },
  missed: { badge: 'bg-bad-soft text-bad', fill: 'bg-bad-fill', Icon: TriangleAlert },
  achieved: { badge: 'bg-good-soft text-good', fill: 'bg-good-fill', Icon: Check },
  exceeded: { badge: 'bg-good-soft text-good', fill: 'bg-good-fill', Icon: CheckCheck },
}

export function StatusBadge({ status }: { status: KpiStatus }) {
  const { badge, Icon } = STATUS_STYLE[status]
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold whitespace-nowrap ${badge}`}>
      <Icon className="size-3.5" aria-hidden /> {STATUS_LABEL[status]}
    </span>
  )
}

/** Batang berhenti di 100%. `pace` menandai posisi hari ini dalam bulan berjalan. */
export function ProgressBar({ percent, status, pace, large }: {
  percent: number | null; status: KpiStatus; pace?: number; large?: boolean
}) {
  const width = Math.min(100, percent ?? 0)
  return (
    <div className="relative">
      <div
        role="progressbar"
        aria-label="Pencapaian KPI"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(width)}
        className={`overflow-hidden rounded-full bg-line ${large ? 'h-3' : 'h-1.5'}`}
      >
        <div className={`h-full rounded-full transition-[width] duration-300 ${STATUS_STYLE[status].fill}`} style={{ width: `${width}%` }} />
      </div>
      {pace !== undefined && (
        <span aria-hidden className="absolute -inset-y-1 w-0.5 rounded bg-navy" style={{ left: `calc(${pace * 100}% - 1px)` }} />
      )}
    </div>
  )
}

export function Alert({ tone = 'error', children }: { tone?: 'error' | 'info' | 'success'; children: ReactNode }) {
  const style = { error: 'bg-bad-soft text-bad', info: 'bg-navy-soft text-navy', success: 'bg-good-soft text-good' }[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-lg px-3 py-2.5 ${style}`}>
      {tone === 'error' && <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />}
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-line bg-white p-5">
      <Alert>{message}</Alert>
      <Button variant="secondary" onClick={retry}>Coba lagi</Button>
    </div>
  )
}

export function Loading() {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-16 text-muted">
      <Loader2 className="size-5 animate-spin" aria-hidden /> Memuat data
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 px-6 py-10 text-center">
      <Inbox className="mb-1 size-6 text-muted" aria-hidden />
      <p className="font-semibold">{title}</p>
      {children && <div className="max-w-sm text-muted">{children}</div>}
    </div>
  )
}

export function Modal({ title, onClose, locked, children }: {
  title: string; onClose: () => void; locked?: boolean; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const el = ref.current
    if (el && !el.open) el.showModal()
    return () => el?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        if (!locked) onClose()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl bg-white p-0 text-ink shadow-xl"
    >
      <header className="flex items-center justify-between gap-4 border-b border-line py-3 pr-3 pl-5">
        <h2 id={titleId} className="text-base font-bold">{title}</h2>
        <IconButton label="Tutup" onClick={onClose} disabled={locked}><X /></IconButton>
      </header>
      <div className="p-5">{children}</div>
    </dialog>
  )
}

export function ConfirmDialog({ title, confirmLabel, onConfirm, onClose, children }: {
  title: string; confirmLabel: string; onConfirm: () => Promise<void>; onClose: () => void; children: ReactNode
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Modal title={title} onClose={onClose} locked={busy}>
      <div className="space-y-4">
        <div className="text-muted">{children}</div>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Batal</Button>
          <Button
            variant="danger"
            busy={busy}
            onClick={async () => {
              setBusy(true)
              setError('')
              try {
                await onConfirm()
              } catch (e) {
                setError((e as Error).message)
                setBusy(false)
              }
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

const ToastContext = createContext<(message: string) => void>(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('')
  const timer = useRef(0)
  const show = useCallback((text: string) => {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = window.setTimeout(() => setMessage(''), 3500)
  }, [])
  return (
    <ToastContext value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex justify-center lg:bottom-6">
        {message && (
          <p className="flex items-center gap-2 rounded-lg bg-navy px-4 py-3 font-medium text-white shadow-lg">
            <Check className="size-4" aria-hidden /> {message}
          </p>
        )}
      </div>
    </ToastContext>
  )
}

export function PageHeader({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}
