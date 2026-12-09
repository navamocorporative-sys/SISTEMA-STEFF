import { MessageCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { steffLink, steffMessage, type SteffRequest } from '../lib/steff'
import { track } from '../lib/usage'
import { openExternal } from '../lib/whatsapp'
import type { EventRow } from '../lib/types'

const LABELS: Record<SteffRequest, string> = {
  equipo: 'Contratar equipo STEFF',
  evento: 'Solicitar equipo STEFF',
  edicion: 'Solicitar edición a STEFF',
  respaldo: 'Solicitar respaldo a STEFF',
  renovar: 'Renovar por WhatsApp',
}

/**
 * Botón para contratar servicios de STEFF por WhatsApp.
 * No se muestra al administrador de la plataforma (el propio STEFF).
 */
export default function SteffButton({
  kind,
  event,
  extra,
  label,
  size = 'md',
  variant = 'solid',
  className = '',
  force = false,
}: {
  kind: SteffRequest
  event?: Pick<EventRow, 'event_type' | 'event_date' | 'project_number' | 'evento_place' | 'misa_place' | 'sesion_place'> | null
  extra?: string
  label?: string
  size?: 'sm' | 'md'
  variant?: 'solid' | 'soft'
  className?: string
  force?: boolean
}) {
  const { isPlatformAdmin, settings, account } = useAuth()
  if (isPlatformAdmin && !force) return null
  const business = settings?.business_name || account?.name || ''
  const base = variant === 'solid' ? 'btn-whatsapp' : 'btn border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
  return (
    <button
      type="button"
      className={`${base} ${size === 'sm' ? 'btn-sm' : ''} ${className}`}
      onClick={() => {
        track('action', `STEFF: ${LABELS[kind]}`)
        openExternal(steffLink(steffMessage(kind, business, event, extra)))
      }}
    >
      <MessageCircle className="h-4 w-4" /> {label ?? LABELS[kind]}
    </button>
  )
}
