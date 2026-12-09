import { supabase } from './supabase'

/** Registro de uso del sistema (para las estadísticas del administrador). Nunca interrumpe la app. */
const last = new Map<string, number>()
let disabled = false

export function track(kind: 'page' | 'action', name: string): void {
  if (disabled) return
  const key = `${kind}:${name}`
  const now = Date.now()
  if (kind === 'page' && now - (last.get(key) ?? 0) < 30_000) return
  last.set(key, now)
  void supabase
    .from('usage_events')
    .insert({ kind, name })
    .then(
      ({ error }) => {
        // La tabla aún no existe (falta ejecutar 04_suscripciones.sql): dejar de intentar
        if (error && (error.code === 'PGRST205' || error.code === '42P01' || /not find|does not exist/i.test(error.message))) disabled = true
      },
      () => undefined,
    )
}

const MODULES: Record<string, string> = {
  '': 'Inicio',
  eventos: 'Eventos',
  contratos: 'Contratos',
  entregas: 'Entregas',
  finanzas: 'Finanzas',
  proveedores: 'Proveedores',
  clientes: 'Clientes',
  publicidad: 'Publicidad',
  configuracion: 'Configuración',
  suscriptores: 'Suscriptores',
  terminos: 'Términos',
  privacidad: 'Privacidad',
}

const SUB: Record<string, string> = {
  agenda: 'Agenda',
  equipo: 'Equipo humano',
  'entrega-equipo': 'Entrega de equipo',
  respaldos: 'Respaldos',
  nuevo: 'Nuevo contrato',
  plantillas: 'Plantillas de contrato',
}

/** Convierte una ruta ("/eventos/agenda") en el nombre del módulo ("Agenda"). */
export function moduleName(pathname: string): string {
  const parts = pathname.split('/').filter(Boolean)
  const first = parts[0] ?? ''
  const second = parts[1]
  if (second && SUB[second]) return SUB[second]
  if (first === 'eventos' && second) return 'Detalle de evento'
  if (first === 'clientes' && second) return 'Detalle de cliente'
  if (first === 'contratos' && second) return 'Editar contrato'
  return MODULES[first] ?? first
}
