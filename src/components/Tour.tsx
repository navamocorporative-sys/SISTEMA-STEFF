import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Compass, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { track } from '../lib/usage'

/** Recorrido guiado paso a paso por el sistema. */

interface Step {
  /** Ruta a la que se va en este paso */
  route: string
  /** Elemento del menú que se resalta (atributo data-tour) */
  target?: string
  title: string
  text: string
  tips?: string[]
  /** Solo para administradores del negocio */
  admin?: boolean
}

const STEPS: Step[] = [
  {
    route: '/',
    target: 'nav-inicio',
    title: 'Bienvenido a STEFF',
    text: 'Este es tu Inicio: el resumen de tu negocio para hoy. Te enseñamos cada parte del sistema en unos pasos; puedes salir cuando quieras y repetir el recorrido desde el menú.',
    tips: [
      'Arriba ves tu plan y los días que le quedan a tu suscripción.',
      'Los botones Evento, Contrato y Cliente crean registros al instante.',
      'Las tarjetas muestran eventos del mes, entregas pendientes, respaldos y pagos por cobrar.',
    ],
  },
  {
    route: '/configuracion',
    target: 'nav-configuracion',
    title: 'Primero: configura tu negocio',
    text: 'Llena los datos de tu negocio. Con ellos se llenan solos tus contratos, guías de trabajo y mensajes.',
    tips: [
      'Negocio: nombre, teléfono, dirección y el logo que sale en tus PDF.',
      'Usuarios: crea el acceso de cada persona de tu equipo (administrador o colaborador).',
      'Guía de trabajo predeterminada: las indicaciones que recibe tu equipo en cada evento.',
    ],
    admin: true,
  },
  {
    route: '/clientes',
    target: 'nav-clientes',
    title: 'Clientes',
    text: 'Aquí guardas a cada cliente con sus datos de contacto, notas y el historial de sus eventos.',
    tips: ['Desde la ficha del cliente puedes escribirle por WhatsApp.', 'Al crear un evento puedes elegir un cliente que ya existe o crearlo ahí mismo.'],
  },
  {
    route: '/eventos',
    target: 'nav-eventos',
    title: 'Eventos',
    text: 'El corazón del sistema. Cada evento tiene su número de proyecto, lugares, horarios y todo lo que necesitas para cubrirlo.',
    tips: [
      'Dentro de un evento: venta y pagos, equipo asignado y guía (PDF para tu equipo), familiares, respaldo y entregas, y contratos.',
      'Agenda: calendario de eventos y equipo disponible por fecha.',
      'Equipo humano, Entrega de equipo y Respaldos: tu personal, el equipo que prestas y el material pendiente de respaldar.',
    ],
  },
  {
    route: '/contratos',
    target: 'nav-contratos',
    title: 'Contratos',
    text: 'Crea contratos en minutos: se llenan automáticamente con los datos del cliente y del evento.',
    tips: ['Descárgalos en PDF o envíalos por WhatsApp.', 'Los administradores pueden editar las plantillas de contrato.'],
  },
  {
    route: '/entregas',
    target: 'nav-entregas',
    title: 'Entregas',
    text: 'Controla lo que debes entregar a cada cliente (fotos, video, álbum) y sus fechas límite para que nada se atrase.',
    tips: ['Las entregas vencidas aparecen marcadas.', 'Cuando cambias el estatus queda registrado en el evento.'],
  },
  {
    route: '/finanzas',
    target: 'nav-finanzas',
    title: 'Finanzas',
    text: 'Ventas, pagos recibidos, gastos y ganancia por mes, por año y por evento.',
    tips: ['Registra gastos de cada evento y gastos generales.', 'Exporta tu reporte en PDF.'],
    admin: true,
  },
  {
    route: '/proveedores',
    target: 'nav-proveedores',
    title: 'Proveedores',
    text: 'Tu directorio de proveedores (impresión, álbumes, renta de equipo, etc.) con sus datos y lo que les compras.',
    admin: true,
  },
  {
    route: '/publicidad',
    target: 'nav-publicidad',
    title: 'Publicidad',
    text: 'Planea tus campañas y guarda ideas e inspiración para tus anuncios y redes sociales.',
  },
  {
    route: '/contratar-equipo',
    target: 'steff-equipo',
    title: 'Contratar equipo para evento',
    text: '¿Te hace falta personal? Aquí eliges el equipo que necesitas (fotografía, video, dron, edición y más), escribes los detalles de tu evento y nos envías la solicitud por WhatsApp en un clic.',
    tips: [
      'También encuentras este botón en Inicio, en tus eventos, en la agenda y en tu equipo humano.',
      'En entregas y respaldos puedes pedirnos edición o respaldo de material.',
    ],
  },
  {
    route: '/',
    target: 'opinion',
    title: '¡Listo!',
    text: 'Ya conoces el sistema. Cuéntanos qué te gusta y qué mejorarías con el botón "Danos tu opinión". Puedes repetir este recorrido cuando quieras desde "Recorrido guiado".',
  },
]

function doneKey(userId: string): string {
  return `steff-recorrido-${userId}`
}

/** true si el usuario todavía no ha visto (ni cerrado) el recorrido */
export function tourPending(userId: string): boolean {
  try {
    return localStorage.getItem(doneKey(userId)) === null
  } catch {
    return false
  }
}

const Ctx = createContext<{ start: () => void }>({ start: () => undefined })

export function useTour() {
  return useContext(Ctx)
}

export function TourProvider({ children }: { children: ReactNode }) {
  const { profile, isAdmin, isPlatformAdmin } = useAuth()
  const navigate = useNavigate()
  const [index, setIndex] = useState<number | null>(null)

  const steps = useMemo(() => STEPS.filter((s) => !s.admin || isAdmin), [isAdmin])

  const start = useCallback(() => {
    setIndex(0)
    track('action', 'Abrió el recorrido guiado')
  }, [])

  // Primera vez que entra un suscriptor o su equipo: se abre solo
  useEffect(() => {
    if (!profile || isPlatformAdmin) return
    if (!tourPending(profile.id)) return
    const t = window.setTimeout(() => setIndex(0), 800)
    return () => window.clearTimeout(t)
  }, [profile, isPlatformAdmin])

  const finish = useCallback(() => {
    setIndex(null)
    if (profile) {
      try {
        localStorage.setItem(doneKey(profile.id), String(Date.now()))
      } catch {
        /* almacenamiento no disponible */
      }
    }
  }, [profile])

  const step = index !== null ? steps[index] : null

  useEffect(() => {
    if (step) navigate(step.route)
  }, [step, navigate])

  useEffect(() => {
    if (index === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish()
      if (e.key === 'ArrowRight') setIndex((i) => (i !== null && i < steps.length - 1 ? i + 1 : i))
      if (e.key === 'ArrowLeft') setIndex((i) => (i !== null && i > 0 ? i - 1 : i))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, steps.length, finish])

  const api = useMemo(() => ({ start }), [start])

  return (
    <Ctx.Provider value={api}>
      {children}
      {step && index !== null && (
        <TourCard
          step={step}
          index={index}
          total={steps.length}
          onPrev={() => setIndex(index - 1)}
          onNext={() => (index < steps.length - 1 ? setIndex(index + 1) : finish())}
          onClose={finish}
        />
      )}
    </Ctx.Provider>
  )
}

function visibleTarget(name: string): HTMLElement | null {
  const els = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`))
  return els.find((el) => el.offsetParent !== null && el.getBoundingClientRect().width > 0) ?? null
}

function TourCard({
  step,
  index,
  total,
  onPrev,
  onNext,
  onClose,
}: {
  step: Step
  index: number
  total: number
  onPrev: () => void
  onNext: () => void
  onClose: () => void
}) {
  const [rect, setRect] = useState<DOMRect | null>(null)

  useLayoutEffect(() => {
    let frame = 0
    const update = () => {
      const el = step.target ? visibleTarget(step.target) : null
      setRect(el ? el.getBoundingClientRect() : null)
    }
    update()
    // la página cambia al navegar: se vuelve a medir un momento después
    const t1 = window.setTimeout(update, 150)
    const t2 = window.setTimeout(update, 500)
    const onResize = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onResize, true)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onResize, true)
    }
  }, [step])

  const last = index === total - 1
  const pad = 6

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={step.title}>
      {rect ? (
        <div
          className="pointer-events-none absolute rounded-xl ring-4 ring-navy-400 transition-all duration-300"
          style={{
            top: rect.top - pad,
            left: rect.left - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
            boxShadow: '0 0 0 9999px rgba(16, 14, 40, 0.55)',
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-navy-950/55" />
      )}
      <div className="absolute inset-x-3 bottom-3 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[420px]">
        <div className="overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="h-1 bg-slate-100">
            <div className="h-1 bg-navy-600 transition-all duration-300" style={{ width: `${((index + 1) / total) * 100}%` }} />
          </div>
          <div className="p-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-navy-600">
                <Compass className="h-3.5 w-3.5" /> Paso {index + 1} de {total}
              </span>
              <button className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={onClose} aria-label="Cerrar recorrido">
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className="text-lg font-extrabold text-navy-900">{step.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{step.text}</p>
            {step.tips && (
              <ul className="mt-3 space-y-1.5">
                {step.tips.map((t) => (
                  <li key={t} className="flex gap-2 text-sm text-slate-700">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-navy-500" />
                    {t}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-5 flex items-center justify-between">
              <button className="text-sm font-semibold text-slate-500 hover:text-slate-800" onClick={onClose}>
                {last ? '' : 'Saltar recorrido'}
              </button>
              <div className="flex gap-2">
                {index > 0 && (
                  <button className="btn-secondary btn-sm" onClick={onPrev}>
                    <ChevronLeft className="h-4 w-4" /> Anterior
                  </button>
                )}
                <button className="btn-primary btn-sm" onClick={onNext}>
                  {last ? 'Terminar' : 'Siguiente'} {!last && <ChevronRight className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
