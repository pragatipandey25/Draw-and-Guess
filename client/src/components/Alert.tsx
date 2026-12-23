import { AlertCircle, CheckCircle2, Info } from 'lucide-react'

type AlertVariant = 'error' | 'success' | 'info'

interface AlertProps {
  variant?: AlertVariant
  message: string
}

const VARIANT_STYLES: Record<
  AlertVariant,
  { container: string; icon: typeof AlertCircle }
> = {
  error: {
    container: 'border-rose-500/40 bg-rose-500/10 text-rose-200',
    icon: AlertCircle,
  },
  success: {
    container: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
    icon: CheckCircle2,
  },
  info: {
    container: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-200',
    icon: Info,
  },
}

export function Alert({ variant = 'info', message }: AlertProps) {
  const { container, icon: Icon } = VARIANT_STYLES[variant]

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm ${container}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}
