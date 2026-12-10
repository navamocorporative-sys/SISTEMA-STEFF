import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Camera, Clapperboard, Minus, MessageCircle, Plane, Plus, Printer, Sparkles, UserRound, Wand2 } from 'lucide-react'
import { Card, Field, PageHeader } from '../components/ui'
import { useQuery } from '../hooks/useQuery'
import { listEvents } from '../lib/data'
import { EVENT_TYPES } from '../lib/constants'
import { fmtDate, fmtLongDate, fmtTime, todayISO } from '../lib/format'
import { steffLink } from '../lib/steff'
import { openExternal } from '../lib/whatsapp'
import { track } from '../lib/usage'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import type { EventWithClient } from '../lib/types'

/** Solicitud de equipo para un evento: el suscriptor elige qué necesita y lo envía por WhatsApp. */

interface ServiceDef {
  key: string
  label: string
  unit: string
  icon: typeof Camera
}

const SERVICES: ServiceDef[] = [
  { key: 'foto', label: 'Fotografía', unit: 'fotógrafo(s)', icon: Camera },
  { key: 'video', label: 'Video', unit: 'videógrafo(s)', icon: Clapperboard },
  { key: 'dron', label: 'Dron', unit: 'piloto(s) de dron', icon: Plane },
  { key: 'asistente', label: 'Asistente / iluminación', unit: 'asistente(s)', icon: UserRound },
  { key: 'edicion_foto', label: 'Edición de fotos', unit: 'editor(es)', icon: Wand2 },
  { key: 'edicion_video', label: 'Edición de video', unit: 'editor(es)', icon: Sparkles },
  { key: 'impresion', label: 'Impresión', unit: 'servicio(s)', icon: Printer },
]

function placeOf(e: EventWithClient): string {
  return e.evento_place || e.misa_place || e.sesion_place || ''
}

function hoursOf(e: EventWithClient): { start: string; end: string } {
  const starts = [e.sesion_start, e.misa_start, e.evento_start].filter(Boolean) as string[]
  const ends = [e.sesion_end, e.misa_end, e.evento_end].filter(Boolean) as string[]
  return { start: starts.sort()[0]?.slice(0, 5) ?? '', end: ends.sort().slice(-1)[0]?.slice(0, 5) ?? '' }
}

export default function HireTeamPage() {
  const { settings, account, profile } = useAuth()
  const toast = useToast()
  const [params] = useSearchParams()
  const events = useQuery(listEvents, [])

  const [eventId, setEventId] = useState(params.get('evento') ?? '')
  const [type, setType] = useState('')
  const [date, setDate] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [place, setPlace] = useState('')
  const [city, setCity] = useState('')
  const [qty, setQty] = useState<Record<string, number>>({})
  const [specs, setSpecs] = useState('')
  const [budget, setBudget] = useState('')
  const [contact, setContact] = useState('')

  const upcoming = useMemo(() => (events.data ?? []).filter((e) => e.event_date >= todayISO() && e.status !== 'cancelado').sort((a, b) => a.event_date.localeCompare(b.event_date)), [events.data])

  // Al elegir un evento registrado se llenan sus datos
  useEffect(() => {
    if (!eventId || !events.data) return
    const e = events.data.find((x) => x.id === eventId)
    if (!e) return
    const h = hoursOf(e)
    setType(e.event_type)
    setDate(e.event_date)
    setStart(h.start)
    setEnd(h.end)
    setPlace(placeOf(e))
    setCity(settings?.city ?? '')
  }, [eventId, events.data, settings?.city])

  useEffect(() => {
    if (!city && settings?.city) setCity(settings.city)
    if (!contact) setContact(profile?.full_name ?? '')
    // solo al cargar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.city, profile?.full_name])

  const setCount = (key: string, n: number) => setQty((q) => ({ ...q, [key]: Math.max(0, Math.min(20, n)) }))
  const chosen = SERVICES.filter((s) => (qty[s.key] ?? 0) > 0)

  const message = useMemo(() => {
    const ev = events.data?.find((x) => x.id === eventId)
    const business = settings?.business_name || account?.name || ''
    const lines = ['Hola, quiero contratar equipo para un evento:', '']
    if (type) lines.push(`• Tipo de evento: ${type}`)
    if (date) lines.push(`• Fecha: ${fmtLongDate(date)}`)
    if (start || end) lines.push(`• Horario: ${start ? fmtTime(start) : '?'}${end ? ` a ${fmtTime(end)}` : ''}`)
    if (place) lines.push(`• Lugar: ${place}`)
    if (city) lines.push(`• Ciudad: ${city}`)
    if (ev) lines.push(`• Proyecto: ${ev.project_number}`)
    lines.push('', 'Equipo que necesito:')
    if (chosen.length) for (const s of chosen) lines.push(`• ${s.label}: ${qty[s.key]} ${s.unit}`)
    else lines.push('• (por definir)')
    if (specs.trim()) lines.push('', 'Especificaciones:', specs.trim())
    if (budget.trim()) lines.push('', `Presupuesto aproximado: ${budget.trim()}`)
    lines.push('')
    if (business) lines.push(`Negocio: ${business}`)
    if (contact.trim()) lines.push(`Contacto: ${contact.trim()}`)
    return lines.join('\n')
  }, [events.data, eventId, settings?.business_name, account?.name, type, date, start, end, place, city, chosen, qty, specs, budget, contact])

  const send = (e: FormEvent) => {
    e.preventDefault()
    if (!chosen.length) return toast.error('Elige al menos un servicio y cuántas personas necesitas.')
    if (!date) return toast.error('Escribe la fecha del evento.')
    track('action', 'Solicitó equipo para evento')
    openExternal(steffLink(message))
  }

  return (
    <div>
      <PageHeader title="Contratar equipo para evento" subtitle="Dinos qué personal necesitas para tu evento y envíanos la solicitud por WhatsApp en un clic." />
      <form onSubmit={send} className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="1. ¿Qué equipo necesitas?">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {SERVICES.map((s) => {
                const n = qty[s.key] ?? 0
                const Icon = s.icon
                return (
                  <div key={s.key} className={`flex items-center gap-3 rounded-xl border p-3 transition ${n > 0 ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 bg-white'}`}>
                    <button type="button" onClick={() => setCount(s.key, n > 0 ? 0 : 1)} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${n > 0 ? 'bg-emerald-600 text-white' : 'bg-navy-50 text-navy-700'}`} aria-label={`Elegir ${s.label}`}>
                      <Icon className="h-5 w-5" />
                    </button>
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setCount(s.key, n > 0 ? 0 : 1)}>
                      <p className="font-semibold text-navy-900">{s.label}</p>
                      <p className="text-xs text-slate-500">{n > 0 ? `${n} ${s.unit}` : 'Toca para agregar'}</p>
                    </button>
                    <div className="flex items-center gap-1">
                      <button type="button" className="btn-icon" onClick={() => setCount(s.key, n - 1)} disabled={n === 0} aria-label={`Menos ${s.label}`}>
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-6 text-center font-bold text-navy-900">{n}</span>
                      <button type="button" className="btn-icon" onClick={() => setCount(s.key, n + 1)} aria-label={`Más ${s.label}`}>
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>

          <Card title="2. Datos del evento">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Evento registrado (opcional)" hint="Elige uno de tus eventos para llenar los datos solos" className="sm:col-span-2">
                <select className="input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
                  <option value="">— Escribir los datos a mano —</option>
                  {upcoming.map((e) => (
                    <option key={e.id} value={e.id}>
                      {fmtDate(e.event_date)} · {e.event_type} · {e.clients?.full_name ?? e.main_names}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Tipo de evento">
                <input className="input" list="tipos-evento" value={type} onChange={(e) => setType(e.target.value)} placeholder="Boda, XV años…" />
                <datalist id="tipos-evento">
                  {EVENT_TYPES.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </Field>
              <Field label="Fecha" required>
                <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <Field label="Hora de inicio">
                <input className="input" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
              </Field>
              <Field label="Hora de término">
                <input className="input" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
              </Field>
              <Field label="Lugar">
                <input className="input" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Salón, iglesia, jardín…" />
              </Field>
              <Field label="Ciudad">
                <input className="input" value={city} onChange={(e) => setCity(e.target.value)} />
              </Field>
            </div>
          </Card>

          <Card title="3. Especificaciones">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="¿Qué necesitas que hagan?" hint="Cobertura, estilo, equipo que deben llevar, código de vestimenta, entregables…" className="sm:col-span-2">
                <textarea className="input min-h-[120px]" value={specs} onChange={(e) => setSpecs(e.target.value)} placeholder="Ej. Cobertura completa de misa y recepción, cámara full frame, flash, vestimenta negra. Entregar material el mismo día." />
              </Field>
              <Field label="Presupuesto aproximado (opcional)">
                <input className="input" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="$" />
              </Field>
              <Field label="Nombre de contacto">
                <input className="input" value={contact} onChange={(e) => setContact(e.target.value)} />
              </Field>
            </div>
          </Card>
        </div>

        <div className="xl:sticky xl:top-6 xl:self-start">
          <div className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm">
            <div className="bg-emerald-600 px-5 py-4 text-white">
              <p className="flex items-center gap-2 font-bold">
                <MessageCircle className="h-5 w-5" /> Tu solicitud
              </p>
              <p className="text-sm text-emerald-50">Así llegará el mensaje por WhatsApp</p>
            </div>
            <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words bg-emerald-50/50 p-5 font-sans text-sm text-slate-700">{message}</pre>
            <div className="border-t border-emerald-100 p-4">
              <button type="submit" className="btn-whatsapp w-full py-3 text-base">
                <MessageCircle className="h-5 w-5" /> Enviar solicitud por WhatsApp
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
