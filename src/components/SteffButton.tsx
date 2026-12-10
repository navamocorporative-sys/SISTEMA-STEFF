import { MessageCircle, UsersRound } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { steffLink, steffMessage, type SteffRequest } from '../lib/steff'
import { track } from '../lib/usage'
import { openExternal } from '../lib/whatsapp'
import type { EventRow } from '../lib/types'

const LABELS: Record<SteffRequest | 'rapido', string> = {
  equipo: 'Contratar equipo para evento',
  evento: 'Contratar equipo para este evento',
  edicion: 'Solicitar edición',
  respaldo: 'Solicitar respaldo',
  renovar: 'Renovar por WhatsApp',
  rapido: 'Enviar WhatsApp',
}

/**
 * Botones para contratar servicios por WhatsApp.
 * "equipo" y "evento" abren la página Contratar equipo para evento (con el evento ya elegido);
 * los demás abren WhatsApp directo con el mensaje listo.
 * No se muestran al administrador de la plataforma.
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
  kind: SteffRequest | 'rapido'
  event?: (Pick<EventRow, 'event_type' | 'event_date' | 'project_number' | 'evento_place' | 'misa_place' | 'sesion_place'> & { id?: string }) | null
  extra?: string
  label?: string
  size?: 'sm' | 'md' | 'lg'
  variant?: 'solid' | 'soft' | 'white' | 'glass'
  className?: string
  force?: boolean
}) {
  const { isPlatformAdmin, settings, account } = useAuth()
  const navigate = useNavigate()
  if (isPlatformAdmin && !force) return null
  const business = settings?.business_name || account?.name || ''
  const base =
    variant === 'solid'
      ? 'btn-whatsapp shadow-sm'
      : variant === 'white'
        ? 'btn bg-white text-emerald-700 shadow-sm hover:bg-emerald-50'
        : variant === 'glass'
          ? 'btn border border-white/50 bg-white/10 text-white hover:bg-white/20'
        : 'btn border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
  const sizeCls = size === 'sm' ? 'btn-sm' : size === 'lg' ? 'px-5 py-3 text-base' : ''
  const Icon = kind === 'equipo' || kind === 'evento' ? UsersRound : MessageCircle
  return (
    <button
      type="button"
      className={`${base} ${sizeCls} font-bold ${className}`}
      onClick={() => {
        track('action', `Contacto: ${label ?? LABELS[kind]}`)
        if (kind === 'equipo' || kind === 'evento') {
          navigate(event?.id ? `/contratar-equipo?evento=${event.id}` : '/contratar-equipo')
          return
        }
        openExternal(steffLink(steffMessage(kind === 'rapido' ? 'equipo' : kind, business, event, extra)))
      }}
    >
      <Icon className={size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'} /> {label ?? LABELS[kind]}
    </button>
  )
}
