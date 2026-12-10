import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Star } from 'lucide-react'
import { Field, Modal } from './ui'
import { supabase } from '../lib/supabase'
import { track } from '../lib/usage'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { tourPending } from './Tour'

interface FeedbackApi {
  open: () => void
  /** true cuando el usuario ya tiene eventos y aún no ha enviado su opinión */
  pending: boolean
}

const Ctx = createContext<FeedbackApi>({ open: () => undefined, pending: false })

const DISMISS_DAYS = 7

function storageKey(userId: string): string {
  return `steff-opinion-${userId}`
}

function readFlag(userId: string): string | null {
  try {
    return localStorage.getItem(storageKey(userId))
  } catch {
    return null
  }
}

function writeFlag(userId: string, value: string): void {
  try {
    localStorage.setItem(storageKey(userId), value)
  } catch {
    /* almacenamiento no disponible */
  }
}

/** Opiniones de los usuarios: ventana emergente después del primer evento y botón permanente. */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const { profile, isPlatformAdmin, isAdmin } = useAuth()
  const [show, setShow] = useState(false)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    if (!profile || isPlatformAdmin) return
    let alive = true
    const run = async () => {
      const flag = readFlag(profile.id)
      if (flag === 'enviada') return
      const sent = await supabase.from('feedback').select('id', { count: 'exact', head: true }).eq('user_id', profile.id)
      if (!alive || sent.error) return
      if ((sent.count ?? 0) > 0) {
        writeFlag(profile.id, 'enviada')
        return
      }
      const events = await supabase.from('events').select('id', { count: 'exact', head: true })
      if (!alive || events.error || (events.count ?? 0) < 1) return
      setPending(true)
      const dismissedAt = flag ? Number(flag) : 0
      // no se encima con el recorrido guiado de la primera vez
      if (isAdmin && !tourPending(profile.id) && (!dismissedAt || Date.now() - dismissedAt > DISMISS_DAYS * 86_400_000)) {
        window.setTimeout(() => alive && setShow(true), 1500)
      }
    }
    void run()
    return () => {
      alive = false
    }
  }, [profile, isPlatformAdmin, isAdmin])

  const open = useCallback(() => setShow(true), [])
  const api = useMemo(() => ({ open, pending }), [open, pending])

  const close = (sent: boolean) => {
    setShow(false)
    if (!profile) return
    if (sent) {
      writeFlag(profile.id, 'enviada')
      setPending(false)
    } else if (readFlag(profile.id) !== 'enviada') {
      writeFlag(profile.id, String(Date.now()))
    }
  }

  return (
    <Ctx.Provider value={api}>
      {children}
      <FeedbackModal open={show} onClose={close} />
    </Ctx.Provider>
  )
}

export function useFeedback(): FeedbackApi {
  return useContext(Ctx)
}

function FeedbackModal({ open, onClose }: { open: boolean; onClose: (sent: boolean) => void }) {
  const toast = useToast()
  const [rating, setRating] = useState(0)
  const [likes, setLikes] = useState('')
  const [improvements, setImprovements] = useState('')
  const [recommendations, setRecommendations] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!rating && !likes.trim() && !improvements.trim() && !recommendations.trim()) {
      return toast.error('Escribe al menos una respuesta o elige una calificación.')
    }
    setSaving(true)
    const { error } = await supabase.from('feedback').insert({
      rating: rating || null,
      likes: likes.trim(),
      improvements: improvements.trim(),
      recommendations: recommendations.trim(),
    })
    setSaving(false)
    if (error) return toast.error(error)
    track('action', 'Envió opinión')
    toast.success('¡Gracias! Tu opinión nos ayuda a mejorar.')
    setRating(0)
    setLikes('')
    setImprovements('')
    setRecommendations('')
    onClose(true)
  }

  return (
    <Modal
      open={open}
      onClose={() => onClose(false)}
      title="¿Qué te parece el sistema?"
      footer={
        <>
          <button className="btn-ghost" onClick={() => onClose(false)}>
            Ahora no
          </button>
          <button className="btn-primary" onClick={() => void submit()} disabled={saving}>
            {saving ? 'Enviando…' : 'Enviar opinión'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">Ya registraste tu primer evento. Cuéntanos qué te gusta y qué te gustaría que mejoráramos: lo leemos todo.</p>
        <div>
          <span className="label">Calificación</span>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} estrellas`} className="p-0.5">
                <Star className={`h-7 w-7 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
              </button>
            ))}
          </div>
        </div>
        <Field label="¿Qué es lo que más te gusta?">
          <textarea className="input min-h-[70px]" value={likes} onChange={(e) => setLikes(e.target.value)} />
        </Field>
        <Field label="¿Qué te gustaría que mejoráramos?">
          <textarea className="input min-h-[70px]" value={improvements} onChange={(e) => setImprovements(e.target.value)} />
        </Field>
        <Field label="Recomendaciones o ideas nuevas">
          <textarea className="input min-h-[70px]" value={recommendations} onChange={(e) => setRecommendations(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
