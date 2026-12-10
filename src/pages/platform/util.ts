import type { Tone } from '../../lib/constants'
import { daysUntil } from '../../lib/format'
import type { AccountRow, AccountState } from './types'

export function accountState(a: Pick<AccountRow, 'status' | 'expires_on' | 'is_trial' | 'is_mine'>): AccountState {
  if (a.is_mine) return 'propia'
  if (a.status === 'suspendida') return 'suspendida'
  if (a.expires_on && daysUntil(a.expires_on) < 0) return 'vencida'
  if (a.expires_on && daysUntil(a.expires_on) <= 7) return 'por_vencer'
  if (a.is_trial) return 'prueba'
  return 'activa'
}

export const STATE_LABEL: Record<AccountState, { label: string; tone: Tone }> = {
  propia: { label: 'Tu negocio', tone: 'navy' },
  activa: { label: 'Activa', tone: 'green' },
  prueba: { label: 'Prueba gratis', tone: 'blue' },
  por_vencer: { label: 'Por vencer', tone: 'amber' },
  vencida: { label: 'Vencida', tone: 'red' },
  suspendida: { label: 'Suspendida', tone: 'gray' },
}

export function addDaysISO(base: string | null, days: number): string {
  const today = new Date()
  const start = base ? new Date(`${base}T12:00:00`) : today
  // Al agregar días se cuenta desde hoy si ya venció; al quitar, desde la fecha actual de vencimiento
  const from = days > 0 && start < today ? today : start
  from.setDate(from.getDate() + days)
  return `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}-${String(from.getDate()).padStart(2, '0')}`
}

export const CHART_COLORS = ['#5b52e9', '#928cf8', '#1b1840', '#c9a66b', '#4a40d1', '#b7b3fb', '#2f2a8a', '#d6d3fd']

/** Días que faltan para la fecha (negativo si ya pasó). */
export function daysFromToday(iso: string | null): number | null {
  if (!iso) return null
  const t = new Date()
  const today = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())
  const [y, m, d] = iso.split('-').map(Number)
  return Math.round((Date.UTC(y, m - 1, d) - today) / 86_400_000)
}
