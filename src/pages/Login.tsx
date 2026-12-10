import { useEffect, useState, type FormEvent } from 'react'
import { Building2, Eye, EyeOff, Lock, Mail, MapPin, Phone, User } from 'lucide-react'
import logo from '../assets/logo-steff.png'
import { useAuth } from '../context/AuthContext'
import { friendlyError, isConfigured } from '../lib/supabase'
import { Spinner } from '../components/ui'
import LegalModal from '../components/legal/LegalModal'
import type { LegalKind } from '../components/legal/LegalDoc'
import { LEGAL_ACCEPT_FLAG, hasAccepted } from '../lib/legal'

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

export default function Login() {
  const { signIn, signUp, signInWithGoogle } = useAuth()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [business, setBusiness] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [confirmSent, setConfirmSent] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [legal, setLegal] = useState<LegalKind | null>(null)
  const [accepted, setAccepted] = useState(false)
  const knownUser = username.trim() !== '' && hasAccepted(username)

  // Si Google regresó con error, se muestra y se limpia la dirección
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const desc = q.get('error_description') || q.get('error')
    if (desc) {
      setError(friendlyError(new Error(desc.replace(/\+/g, ' '))))
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash || '#/'}`)
    }
  }, [])

  const markAccepted = () => {
    try {
      sessionStorage.setItem(LEGAL_ACCEPT_FLAG, '1')
    } catch {
      /* almacenamiento no disponible */
    }
  }

  const switchMode = (m: 'login' | 'signup') => {
    setMode(m)
    setError(null)
    setConfirmSent(false)
  }

  const google = async () => {
    if (mode === 'signup' && !accepted) {
      setError('Para crear tu cuenta acepta los Términos y condiciones y el Aviso de privacidad.')
      return
    }
    if (accepted) markAccepted()
    setError(null)
    setLoading(true)
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(friendlyError(err))
      setLoading(false)
    }
  }

  const submitSignup = async (e: FormEvent) => {
    e.preventDefault()
    if (!business.trim()) return setError('Escribe el nombre de tu negocio.')
    if (!fullName.trim()) return setError('Escribe tu nombre.')
    if (!/^\S+@\S+\.\S+$/.test(username.trim())) return setError('Escribe un correo válido.')
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.')
    if (!accepted) return setError('Para crear tu cuenta acepta los Términos y condiciones y el Aviso de privacidad.')
    markAccepted()
    setLoading(true)
    setError(null)
    try {
      const r = await signUp({ business, fullName, phone, city, email: username, password })
      if (r === 'confirmar') setConfirmSent(true)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setLoading(false)
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError('Escribe tu usuario o correo y tu contraseña.')
      return
    }
    // Si no marca la casilla y nunca ha aceptado, se le pide una sola vez después de entrar
    if (accepted) {
      try {
        sessionStorage.setItem(LEGAL_ACCEPT_FLAG, '1')
      } catch {
        /* almacenamiento no disponible */
      }
    }
    setLoading(true)
    setError(null)
    try {
      await signIn(username, password)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen">
      <div className="relative hidden flex-1 overflow-hidden bg-gradient-to-br from-navy-900 via-navy-900 to-navy-950 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/5" />
        <div className="absolute -bottom-32 -left-16 h-[28rem] w-[28rem] rounded-full bg-white/5" />
        <p className="relative font-display text-sm font-bold uppercase tracking-[0.3em] text-navy-200">Sistema para eventos</p>
        <div className="relative">
          <h1 className="font-display text-4xl font-extrabold leading-tight text-white">
            Todo tu negocio de eventos,
            <br />
            en un solo lugar.
          </h1>
          <p className="mt-4 max-w-md text-navy-100">
            Eventos, contratos, equipo de trabajo, entregas, finanzas, proveedores, clientes y publicidad.
          </p>
        </div>
        <p className="relative text-xs text-navy-300">© {new Date().getFullYear()} STEFF</p>
      </div>

      <div className="flex flex-1 items-center justify-center bg-white px-6 py-12">
        <form onSubmit={mode === 'login' ? submit : submitSignup} className="w-full max-w-sm" noValidate>
          <img src={logo} alt="STEFF" className="mx-auto mb-8 h-auto w-full max-w-[300px]" />
          <h2 className="text-center text-2xl font-extrabold">{mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}</h2>
          <p className="mb-6 mt-1 text-center text-sm text-slate-500">
            {mode === 'login' ? 'Ingresa con tu usuario o correo y tu contraseña' : 'Registra tu negocio y pruébalo gratis'}
          </p>

          <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
            <button type="button" onClick={() => switchMode('login')} className={`rounded-lg py-2 transition ${mode === 'login' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500 hover:text-navy-900'}`}>
              Iniciar sesión
            </button>
            <button type="button" onClick={() => switchMode('signup')} className={`rounded-lg py-2 transition ${mode === 'signup' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500 hover:text-navy-900'}`}>
              Crear cuenta
            </button>
          </div>

          {confirmSent && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              ¡Listo! Te enviamos un correo a <b>{username.trim()}</b>. Abre el enlace para activar tu cuenta y después inicia sesión.
            </div>
          )}

          {mode === 'signup' && (
            <>
              <label className="label" htmlFor="business">
                Nombre de tu negocio
              </label>
              <div className="relative mb-4">
                <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input id="business" className="input py-2.5 pl-9" value={business} onChange={(e) => setBusiness(e.target.value)} placeholder="Ej. Estudio Aurora" />
              </div>
              <label className="label" htmlFor="fullname">
                Tu nombre
              </label>
              <div className="relative mb-4">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input id="fullname" className="input py-2.5 pl-9" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="mb-4 grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="phone">
                    WhatsApp
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input id="phone" className="input py-2.5 pl-9" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="city">
                    Ciudad
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input id="city" className="input py-2.5 pl-9" value={city} onChange={(e) => setCity(e.target.value)} />
                  </div>
                </div>
              </div>
            </>
          )}

          {!isConfigured && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              Falta configurar la conexión con Supabase (archivo <b>.env</b> o variables del hosting). Revisa el README.
            </div>
          )}

          <label className="label" htmlFor="username">
            {mode === 'login' ? 'Usuario o correo' : 'Correo'}
          </label>
          <div className="relative mb-4">
            {mode === 'login' ? (
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            ) : (
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            )}
            <input
              id="username"
              className="input py-2.5 pl-9"
              type={mode === 'login' ? 'text' : 'email'}
              autoComplete={mode === 'login' ? 'username' : 'email'}
              autoCapitalize="none"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={mode === 'login' ? 'Tu usuario o correo' : 'tucorreo@ejemplo.com'}
              autoFocus
            />
          </div>

          <label className="label" htmlFor="password">
            Contraseña
          </label>
          <div className="relative mb-2">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="password"
              className="input py-2.5 pl-9 pr-10"
              type={show ? 'text' : 'password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'login' ? '••••••••' : 'Mínimo 8 caracteres'}
            />
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-navy-900"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {(mode === 'signup' || !knownUser) && (
          <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm text-slate-600">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-navy-700 focus:ring-navy-500"
              checked={accepted}
              onChange={(e) => {
                setAccepted(e.target.checked)
                setError(null)
              }}
            />
            <span>
              He leído y acepto los{' '}
              <button type="button" className="font-semibold text-navy-700 hover:underline" onClick={() => setLegal('terminos')}>
                Términos y condiciones
              </button>{' '}
              y el{' '}
              <button type="button" className="font-semibold text-navy-700 hover:underline" onClick={() => setLegal('privacidad')}>
                Aviso de privacidad
              </button>
              .
            </span>
          </label>
          )}

          {error && <p className="mt-3 rounded-lg bg-red-50 p-2.5 text-sm text-red-700">{error}</p>}

          <button type="submit" className="btn-primary mt-6 w-full py-2.5" disabled={loading}>
            {loading ? <Spinner className="h-4 w-4 text-white" /> : null}
            {mode === 'login' ? 'Entrar' : 'Crear mi cuenta gratis'}
          </button>

          <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <span className="h-px flex-1 bg-slate-200" /> o <span className="h-px flex-1 bg-slate-200" />
          </div>

          <button type="button" onClick={() => void google()} disabled={loading} className="btn w-full border border-slate-300 bg-white py-2.5 text-slate-700 hover:bg-slate-50">
            <GoogleIcon /> {mode === 'login' ? 'Continuar con Google' : 'Registrarme con Google'}
          </button>

          <p className="mt-6 text-center text-sm text-slate-500">
            {mode === 'login' ? (
              <>
                ¿No tienes cuenta?{' '}
                <button type="button" className="font-semibold text-navy-700 hover:underline" onClick={() => switchMode('signup')}>
                  Crea tu cuenta gratis
                </button>
              </>
            ) : (
              <>
                ¿Ya tienes cuenta?{' '}
                <button type="button" className="font-semibold text-navy-700 hover:underline" onClick={() => switchMode('login')}>
                  Inicia sesión
                </button>
              </>
            )}
          </p>

        </form>
        <LegalModal kind={legal} onClose={() => setLegal(null)} />
      </div>
    </div>
  )
}
