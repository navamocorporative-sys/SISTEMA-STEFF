import { useEffect, useState, type ReactNode } from 'react'
import { ShieldCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { LEGAL_ACCEPT_FLAG, LEGAL_VERSION, rememberAccepted } from '../../lib/legal'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { LoadingBlock, Checkbox } from '../ui'
import LegalModal from './LegalModal'
import type { LegalKind } from './LegalDoc'

/** Pide aceptar términos y aviso de privacidad antes de usar el sistema (una vez por versión). */
export default function LegalGate({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth()
  const toast = useToast()
  const [state, setState] = useState<'loading' | 'pending' | 'ok'>('loading')
  const [terms, setTerms] = useState(false)
  const [privacy, setPrivacy] = useState(false)
  const [reading, setReading] = useState<LegalKind | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let alive = true
    if (!profile) return
    supabase
      .from('legal_acceptances')
      .select('id')
      .eq('user_id', profile.id)
      .eq('version', LEGAL_VERSION)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!alive) return
        // Si la tabla aún no existe (migración pendiente) no bloqueamos el sistema.
        if (error) return setState('ok')
        if (data) {
          rememberAccepted(profile.username)
          return setState('ok')
        }
        let flagged = false
        try {
          flagged = sessionStorage.getItem(LEGAL_ACCEPT_FLAG) === '1'
          sessionStorage.removeItem(LEGAL_ACCEPT_FLAG)
        } catch {
          /* almacenamiento no disponible */
        }
        if (!flagged) return setState('pending')
        // Aceptó en la pantalla de inicio de sesión: se registra la aceptación (fecha, usuario y dispositivo)
        void supabase
          .from('legal_acceptances')
          .insert({ version: LEGAL_VERSION, user_agent: navigator.userAgent.slice(0, 300) })
          .then(({ error: insErr }) => {
            const ok = !insErr || insErr.code === '23505'
            if (ok) rememberAccepted(profile.username)
            if (alive) setState(ok ? 'ok' : 'pending')
          })
      })
    return () => {
      alive = false
    }
  }, [profile])

  if (state === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingBlock text="Cargando…" />
      </div>
    )
  }
  if (state === 'ok') return <>{children}</>

  const accept = async () => {
    if (!terms || !privacy) return toast.error('Para continuar marca las dos casillas.')
    setSaving(true)
    const { error } = await supabase
      .from('legal_acceptances')
      .insert({ version: LEGAL_VERSION, user_agent: navigator.userAgent.slice(0, 300) })
    setSaving(false)
    if (error && error.code !== '23505') return toast.error(error)
    rememberAccepted(profile?.username)
    setState('ok')
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="card w-full max-w-lg p-7">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-xl bg-navy-50 p-2.5 text-navy-700">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold">Antes de continuar</h1>
            <p className="text-sm text-slate-500">Lee y acepta las condiciones de uso del sistema.</p>
          </div>
        </div>
        <p className="mb-5 text-sm text-slate-600">
          Tu información y la de tu negocio es privada: solo tú y tu equipo pueden verla. Los datos de uso se utilizan únicamente para mejorar la plataforma.
        </p>
        <div className="space-y-3 rounded-xl border border-slate-200 p-4">
          <div className="flex items-start justify-between gap-3">
            <Checkbox checked={terms} onChange={setTerms} label="He leído y acepto los Términos y condiciones de uso" />
            <button className="shrink-0 text-xs font-semibold text-navy-700 hover:underline" onClick={() => setReading('terminos')}>
              Leer
            </button>
          </div>
          <div className="flex items-start justify-between gap-3">
            <Checkbox checked={privacy} onChange={setPrivacy} label="He leído y acepto el Aviso de privacidad" />
            <button className="shrink-0 text-xs font-semibold text-navy-700 hover:underline" onClick={() => setReading('privacidad')}>
              Leer
            </button>
          </div>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <button className="btn-ghost" onClick={() => void signOut()}>
            Salir
          </button>
          <button className="btn-primary" disabled={!terms || !privacy || saving} onClick={() => void accept()}>
            {saving ? 'Guardando…' : 'Aceptar y continuar'}
          </button>
        </div>
      </div>
      <LegalModal kind={reading} onClose={() => setReading(null)} />
    </div>
  )
}
