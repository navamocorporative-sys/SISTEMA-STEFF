import { Clock, LogOut } from 'lucide-react'
import logo from '../assets/logo-steff.png'
import SteffButton from '../components/SteffButton'
import { useAuth } from '../context/AuthContext'
import { fmtDate } from '../lib/format'

/** Pantalla cuando la suscripción del negocio venció o fue suspendida. */
export default function SubscriptionBlocked() {
  const { subscription, account, signOut } = useAuth()
  const vencida = subscription.reason === 'vencida'
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="card w-full max-w-md p-8 text-center">
        <img src={logo} alt="STEFF" className="mx-auto mb-6 h-16 w-auto" />
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <Clock className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-extrabold">{vencida ? 'Tu suscripción terminó' : 'Tu suscripción está en pausa'}</h1>
        <p className="mt-2 text-sm text-slate-500">
          {vencida
            ? `El acceso de ${account?.name ?? 'tu negocio'} venció el ${fmtDate(subscription.expiresOn)}.`
            : `El acceso de ${account?.name ?? 'tu negocio'} fue suspendido temporalmente.`}{' '}
          Tu información está guardada y segura. Renueva para seguir usando el sistema.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <SteffButton kind="renovar" force className="w-full" />
          <button className="btn-ghost" onClick={() => void signOut()}>
            <LogOut className="h-4 w-4" /> Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  )
}
