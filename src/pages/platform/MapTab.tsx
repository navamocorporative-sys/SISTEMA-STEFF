import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapPin, Search } from 'lucide-react'
import { Card, ErrorBlock, LoadingBlock } from '../../components/ui'
import { useQuery } from '../../hooks/useQuery'
import { supabase } from '../../lib/supabase'
import { fmtDate } from '../../lib/format'
import { coordsFromMapsUrl, geocode } from '../../lib/geo'
import { useToast } from '../../context/ToastContext'

interface MapEvent {
  id: string
  account: string
  account_id: string
  event_type: string
  event_date: string
  project_number: string
  lat: number | null
  lng: number | null
  place: string
  maps_url: string
  city: string
}

// Paleta categórica validada (orden fijo por negocio)
const COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2']

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)
}

export default function MapTab() {
  const toast = useToast()
  const q = useQuery(async () => {
    const { data, error } = await supabase.rpc('platform_events_map')
    if (error) throw error
    return data as MapEvent[]
  }, [])
  const [filter, setFilter] = useState('')
  const [locating, setLocating] = useState<{ done: number; total: number } | null>(null)
  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)

  const accounts = useMemo(() => {
    const m = new Map<string, string>()
    for (const e of q.data ?? []) m.set(e.account_id, e.account)
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [q.data])
  const colorOf = useMemo(() => new Map(accounts.map(([id], i) => [id, COLORS[i % COLORS.length]])), [accounts])

  const visible = (q.data ?? []).filter((e) => !filter || e.account_id === filter)
  const located = visible.filter((e) => e.lat !== null && e.lng !== null)
  const missing = (q.data ?? []).filter((e) => e.lat === null || e.lng === null)

  useEffect(() => {
    if (!mapEl.current || mapRef.current) return
    const map = L.map(mapEl.current, { scrollWheelZoom: false }).setView([29.0729, -110.9559], 11)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map)
    layerRef.current = L.layerGroup().addTo(map)
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [q.data])

  useEffect(() => {
    const map = mapRef.current
    const layer = layerRef.current
    if (!map || !layer) return
    layer.clearLayers()
    const pts: L.LatLngExpression[] = []
    for (const e of located) {
      const ll: L.LatLngExpression = [e.lat as number, e.lng as number]
      pts.push(ll)
      L.circleMarker(ll, { radius: 8, color: '#ffffff', weight: 2, fillColor: colorOf.get(e.account_id) ?? COLORS[0], fillOpacity: 1 })
        .bindPopup(
          `<b>${esc(e.event_type)}</b><br/>${esc(e.account)}<br/>${esc(fmtDate(e.event_date))} · ${esc(e.project_number)}<br/><span style="color:#64748b">${esc(e.place || '')}</span>`,
        )
        .addTo(layer)
    }
    if (pts.length) map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 14 })
  }, [located, colorOf])

  const locateAll = async () => {
    const list = missing
    if (!list.length) return
    setLocating({ done: 0, total: list.length })
    let ok = 0
    for (let i = 0; i < list.length; i++) {
      const e = list[i]
      let c = coordsFromMapsUrl(e.maps_url)
      if (!c && e.place) {
        c = await geocode(`${e.place}, ${e.city}`)
        await new Promise((r) => setTimeout(r, 1100)) // límite del servicio de mapas: 1 consulta por segundo
      }
      if (c) {
        const { error } = await supabase.rpc('platform_set_event_coords', { p_event: e.id, p_lat: c.lat, p_lng: c.lng })
        if (!error) ok++
      }
      setLocating({ done: i + 1, total: list.length })
    }
    setLocating(null)
    toast.success(`Se ubicaron ${ok} de ${list.length} eventos.`)
    void q.reload()
  }

  if (q.loading && !q.data) return <LoadingBlock />
  if (q.error) return <ErrorBlock message={q.error} onRetry={q.reload} />

  return (
    <div className="space-y-4">
      <div className="card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <select className="input lg:w-72" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">Todos los negocios</option>
          {accounts.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <MapPin className="h-4 w-4" /> {located.length} de {visible.length} eventos en el mapa
          {missing.length > 0 && (
            <button className="btn-secondary btn-sm" onClick={() => void locateAll()} disabled={!!locating}>
              <Search className="h-4 w-4" /> {locating ? `Ubicando ${locating.done}/${locating.total}…` : `Ubicar ${missing.length} sin coordenadas`}
            </button>
          )}
        </div>
      </div>
      <div className="card overflow-hidden">
        <div ref={mapEl} className="h-[520px] w-full" />
      </div>
      <Card title="Negocios en el mapa">
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {accounts.map(([id, name]) => (
            <span key={id} className="inline-flex items-center gap-2 text-sm text-slate-700">
              <span className="h-3 w-3 rounded-full ring-2 ring-white" style={{ background: colorOf.get(id) }} />
              {name}
            </span>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Los eventos se ubican con el enlace de Google Maps que se captura en cada evento. Si el enlace es corto (maps.app.goo.gl) se busca por el nombre del lugar.
        </p>
      </Card>
    </div>
  )
}
