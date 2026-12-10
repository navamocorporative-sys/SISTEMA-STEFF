import { createClient } from '@supabase/supabase-js'

/**
 * Limpia la URL del proyecto por si se pegó con rutas de más
 * (ej. ".../rest/v1/", una diagonal final o la URL del panel de Supabase).
 */
function normalizeUrl(raw: string | undefined): string {
  const v = (raw ?? '').trim().replace(/^["']|["']$/g, '')
  if (!v) return ''
  const dash = v.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/i)
  if (dash) return `https://${dash[1]}.supabase.co`
  try {
    const u = new URL(v.startsWith('http') ? v : `https://${v}`)
    return `${u.protocol}//${u.host}`
  } catch {
    return v.replace(/\/+$/, '')
  }
}

const url = normalizeUrl(import.meta.env.VITE_SUPABASE_URL)
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim().replace(/^["']|["']$/g, '')

export const isConfigured = Boolean(url && anonKey && !url.includes('TU-PROYECTO'))

export const supabase = createClient(isConfigured ? url : 'http://localhost', isConfigured ? anonKey : 'public-anon-key', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    // Con Google regresa ?code=… (compatible con las rutas #/ del sistema)
    flowType: 'pkce',
  },
})

/** Dominio interno: el usuario escribe "admin" y se convierte en "admin@steff.app". */
export const USER_DOMAIN = 'steff.app'

export function usernameToEmail(username: string): string {
  const u = username.trim().toLowerCase()
  return u.includes('@') ? u : `${u}@${USER_DOMAIN}`
}

interface PgLikeError {
  message?: string
  code?: string
  details?: string | null
  hint?: string | null
}

/** Convierte errores técnicos en mensajes claros en español. */
export function friendlyError(err: unknown): string {
  if (!err) return 'Ocurrió un error inesperado.'
  const e = err as PgLikeError
  const msg = (e.message ?? String(err)).trim()
  switch (e.code) {
    case '23503':
      return 'No se puede completar: este registro está relacionado con otra información (por ejemplo, eventos o asignaciones). Elimina o cambia primero lo relacionado.'
    case '23505':
      return 'Ya existe un registro con ese mismo dato (por ejemplo, el número de proyecto o el usuario).'
    case '23514':
      return 'Algún valor no es válido. Revisa montos y campos obligatorios.'
    case '42501':
      return 'No tienes permiso para realizar esta acción. Solo el administrador puede hacerlo.'
    case 'PGRST116':
      return 'No se encontró el registro.'
    default:
      break
  }
  if (/row-level security/i.test(msg)) return 'No tienes permiso para realizar esta acción. Solo el administrador puede hacerlo.'
  if (/Invalid login credentials/i.test(msg)) return 'Usuario o contraseña incorrectos.'
  if (/already registered|already been registered|already exists/i.test(msg)) return 'Ya existe una cuenta con ese correo. Inicia sesión.'
  if (/Email not confirmed/i.test(msg)) return 'Confirma tu correo: te enviamos un enlace para activar tu cuenta.'
  if (/provider is not enabled|Unsupported provider/i.test(msg)) return 'El registro con Google todavía no está activado. Usa tu correo por ahora.'
  if (/Password should be at least/i.test(msg)) return 'La contraseña debe tener al menos 8 caracteres.'
  if (/Database error saving new user/i.test(msg)) return 'No se pudo crear la cuenta con ese correo. Intenta con otro.'
  if (/invalid format|Unable to validate email|email address .* is invalid/i.test(msg)) return 'Escribe un correo válido.'
  if (/Signups not allowed/i.test(msg)) return 'Por ahora no se pueden crear cuentas nuevas.'
  if (/rate limit/i.test(msg)) return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.'
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'
  if (/JWT expired/i.test(msg)) return 'Tu sesión expiró. Vuelve a iniciar sesión.'
  return msg || 'Ocurrió un error inesperado.'
}

/** Lanza un error si la respuesta de Supabase trae error; regresa los datos. */
export async function must<T = unknown>(p: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await p
  if (error) throw error
  return data as T
}

/** true/false si el inicio con Google está activado en Supabase; null si no se pudo saber. */
export async function googleEnabled(): Promise<boolean | null> {
  if (!isConfigured) return false
  try {
    const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey } })
    if (!r.ok) return null
    const j = (await r.json()) as { external?: Record<string, boolean> }
    return Boolean(j.external?.google)
  } catch {
    return null
  }
}
