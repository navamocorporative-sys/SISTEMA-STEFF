import { Star } from 'lucide-react'
import { Card, EmptyState, ErrorBlock, LoadingBlock } from '../../components/ui'
import { useQuery } from '../../hooks/useQuery'
import { supabase } from '../../lib/supabase'
import { fmtDateTime } from '../../lib/format'

interface FeedbackRow {
  id: string
  account: string
  username: string | null
  full_name: string | null
  rating: number | null
  likes: string
  improvements: string
  recommendations: string
  created_at: string
}

interface AcceptanceRow {
  id: string
  account: string
  username: string | null
  full_name: string | null
  version: string
  user_agent: string
  accepted_at: string
}

function device(ua: string): string {
  if (/iPhone|iPad/i.test(ua)) return 'iPhone / iPad'
  if (/Android/i.test(ua)) return 'Android'
  if (/Macintosh/i.test(ua)) return 'Mac'
  if (/Windows/i.test(ua)) return 'Windows'
  return ua ? 'Otro' : '—'
}

export function FeedbackTab() {
  const q = useQuery(async () => {
    const { data, error } = await supabase.rpc('platform_feedback')
    if (error) throw error
    return data as FeedbackRow[]
  }, [])
  if (q.loading && !q.data) return <LoadingBlock />
  if (q.error || !q.data) return <ErrorBlock message={q.error ?? 'Error'} onRetry={q.reload} />
  if (!q.data.length) {
    return (
      <div className="card">
        <EmptyState title="Sin opiniones todavía" text="A tus suscriptores se les pide su opinión después de registrar su primer evento." />
      </div>
    )
  }
  const rated = q.data.filter((f) => f.rating)
  const avg = rated.length ? rated.reduce((s, f) => s + (f.rating ?? 0), 0) / rated.length : null
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">
        {q.data.length} opinión(es){avg !== null ? ` · Calificación promedio ${avg.toFixed(1)} de 5` : ''}
      </p>
      {q.data.map((f) => (
        <Card key={f.id}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-navy-900">{f.account}</p>
              <p className="text-xs text-slate-400">
                {f.full_name || f.username} · {fmtDateTime(f.created_at)}
              </p>
            </div>
            {f.rating && (
              <div className="flex" aria-label={`${f.rating} de 5`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className={`h-4 w-4 ${n <= (f.rating ?? 0) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} />
                ))}
              </div>
            )}
          </div>
          <dl className="grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
            <div>
              <dt className="label">Le gusta</dt>
              <dd className="whitespace-pre-line text-slate-700">{f.likes || '—'}</dd>
            </div>
            <div>
              <dt className="label">Quiere que mejoremos</dt>
              <dd className="whitespace-pre-line text-slate-700">{f.improvements || '—'}</dd>
            </div>
            <div>
              <dt className="label">Recomendaciones</dt>
              <dd className="whitespace-pre-line text-slate-700">{f.recommendations || '—'}</dd>
            </div>
          </dl>
        </Card>
      ))}
    </div>
  )
}

export function AcceptancesTab() {
  const q = useQuery(async () => {
    const { data, error } = await supabase.rpc('platform_acceptances')
    if (error) throw error
    return data as AcceptanceRow[]
  }, [])
  if (q.loading && !q.data) return <LoadingBlock />
  if (q.error || !q.data) return <ErrorBlock message={q.error ?? 'Error'} onRetry={q.reload} />
  return (
    <Card title="Aceptación de términos y aviso de privacidad" bodyClass="p-0">
      {q.data.length === 0 ? (
        <EmptyState title="Sin registros" />
      ) : (
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Fecha y hora</th>
                <th>Negocio</th>
                <th>Usuario</th>
                <th>Versión</th>
                <th>Dispositivo</th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((a) => (
                <tr key={a.id}>
                  <td className="whitespace-nowrap">{fmtDateTime(a.accepted_at)}</td>
                  <td className="font-medium">{a.account}</td>
                  <td>
                    <span className="font-mono text-sm">{a.username}</span>
                    {a.full_name && <span className="block text-xs text-slate-400">{a.full_name}</span>}
                  </td>
                  <td>{a.version}</td>
                  <td className="text-xs text-slate-500" title={a.user_agent}>
                    {device(a.user_agent)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
