import { AlertCircle, CheckCircle2, Info } from 'lucide-react'

type AlertVariant = 'error' | 'success' | 'info'

interface AlertProps {
  variant?: AlertVariant
  message: string
}

const VARIANT_STYLES: Record<
  AlertVariant,
  { container: string; iconClass: string; icon: typeof AlertCircle }
> = {
  error: {
    container: 'border-rose-300 bg-rose-50 text-rose-800',
    iconClass: 'text-rose-500',
    icon: AlertCircle,
  },
  success: {
    container: 'border-emerald-300 bg-emerald-50 text-emerald-800',
    iconClass: 'text-emerald-500',
    icon: CheckCircle2,
  },
  info: {
    container: 'border-sky-300 bg-sky-50 text-sky-900',
    iconClass: 'text-sky-500',
    icon: Info,
  },
}

export function Alert({ variant = 'info', message }: AlertProps) {
  const { container, iconClass, icon: Icon } = VARIANT_STYLES[variant]

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-2xl border-2 px-4 py-3 text-sm font-semibold ${container}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconClass}`} aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}
