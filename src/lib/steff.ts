import { fmtLongDate } from './format'
import type { EventRow } from './types'

/** WhatsApp del equipo STEFF (para contratar equipo, ediciones o respaldos). */
export const STEFF_WHATSAPP = '526623072270'

export type SteffRequest = 'equipo' | 'evento' | 'edicion' | 'respaldo' | 'renovar'

const INTRO: Record<SteffRequest, string> = {
  equipo: 'Hola, me hace falta personal para mi evento. ¿Me pueden ayudar?',
  evento: 'Hola STEFF, me gustaría contratar a su equipo para este evento:',
  edicion: 'Hola STEFF, me gustaría solicitar el servicio de edición para este evento:',
  respaldo: 'Hola STEFF, me gustaría solicitar el servicio de respaldo de material:',
  renovar: 'Hola STEFF, quiero renovar o activar mi suscripción al sistema.',
}

export function steffMessage(kind: SteffRequest, business: string, event?: Pick<EventRow, 'event_type' | 'event_date' | 'project_number' | 'evento_place' | 'misa_place' | 'sesion_place'> | null, extra?: string): string {
  const lines = [INTRO[kind]]
  if (event) {
    lines.push('')
    lines.push(`• Evento: ${event.event_type}`)
    lines.push(`• Fecha: ${fmtLongDate(event.event_date)}`)
    const place = event.evento_place || event.misa_place || event.sesion_place
    if (place) lines.push(`• Lugar: ${place}`)
    lines.push(`• Proyecto: ${event.project_number}`)
  }
  if (extra) lines.push('', extra)
  if (business) lines.push('', `Negocio: ${business}`)
  return lines.join('\n')
}

export function steffLink(message: string): string {
  return `https://wa.me/${STEFF_WHATSAPP}?text=${encodeURIComponent(message)}`
}
