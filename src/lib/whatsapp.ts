import { cleanPhone } from './format'

/**
 * Normaliza un teléfono para WhatsApp (formato internacional sin "+").
 * Acepta: 6621234567, 662 123 4567, +52 662 123 4567, 52 1 662 123 4567,
 * 044 662 123 4567, 01 662 123 4567.
 */
export function waPhone(phone: string, countryCode = '52'): string {
  let digits = cleanPhone(phone)
  if (!digits) return ''
  const cc = cleanPhone(countryCode) || '52'
  // Prefijos antiguos de marcación en México (044, 045, 01)
  if (digits.length > 10 && /^(044|045|01)/.test(digits)) digits = digits.replace(/^(044|045|01)/, '')
  if (digits.length === 10) return cc + digits
  // México: el "1" después de la lada (52 1 ...) ya no se usa en WhatsApp
  if (cc === '52' && digits.length === 13 && digits.startsWith('521')) return '52' + digits.slice(3)
  if (digits.length === 11 && digits.startsWith('1') && cc === '52') return cc + digits.slice(1)
  if (digits.length < 10) return ''
  return digits
}

/** Abre un enlace en otra pestaña; si el navegador lo bloquea, abre en la misma. */
export function openExternal(url: string): void {
  const w = window.open(url, '_blank')
  if (!w) window.location.href = url
}

export function waLink(phone: string, message: string, countryCode = '52'): string {
  const p = waPhone(phone, countryCode)
  const text = encodeURIComponent(message)
  return p ? `https://wa.me/${p}?text=${text}` : `https://wa.me/?text=${text}`
}

export function openWhatsApp(phone: string, message: string, countryCode = '52'): void {
  openExternal(waLink(phone, message, countryCode))
}

/** Intenta compartir un archivo directamente (celulares). Regresa true si se compartió. */
export async function shareFile(blob: Blob, fileName: string, text: string): Promise<boolean> {
  try {
    const file = new File([blob], fileName, { type: blob.type || 'application/pdf' })
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
    if (nav.share && nav.canShare && nav.canShare({ files: [file] })) {
      await nav.share({ files: [file], text, title: fileName })
      return true
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return true
  }
  return false
}

/**
 * Abre WhatsApp con un mensaje que se prepara de forma asíncrona (por ejemplo,
 * después de generar y subir un PDF). La ventana se abre de inmediato para que
 * el navegador no la bloquee.
 */
export async function sendViaWhatsApp(phone: string, buildMessage: () => Promise<string>, countryCode = '52'): Promise<void> {
  const win = window.open('about:blank', '_blank')
  try {
    const msg = await buildMessage()
    const url = waLink(phone, msg, countryCode)
    if (win && !win.closed) win.location.href = url
    else openExternal(url)
  } catch (e) {
    win?.close()
    throw e
  }
}
