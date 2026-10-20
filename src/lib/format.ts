import type { Priority } from '@/types/crm'

export function formatCurrency(value?: number | null) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value ?? 0)
}

export function formatDate(value?: string | Date | null) {
  if (!value) return '—'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(date)
}

export function formatLongDate(value = new Date()) {
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(value)
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

export function mondayOf(date = new Date()) {
  const copy = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const day = copy.getUTCDay()
  copy.setUTCDate(copy.getUTCDate() + (day === 0 ? -6 : 1 - day))
  return copy.toISOString().slice(0, 10)
}

export function dateInput(value?: string | null) {
  return value ? value.slice(0, 10) : ''
}

export function maskCnpj(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 14)
  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

export function priorityLabel(priority: Priority) {
  return ({ alta: 'Alta', media: 'Média', baixa: 'Baixa', nao_avaliada: 'Não avaliada' } as const)[
    priority
  ]
}

export function roleLabel(role?: string) {
  return (
    (
      { admin: 'Administrador', gerente: 'Gerente', vendedor: 'Vendedor' } as Record<string, string>
    )[role ?? ''] ?? role
  )
}

export function escapeFilter(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
}

export function fullDate(value: string) {
  return value ? `${value} 00:00:00.000Z` : ''
}
