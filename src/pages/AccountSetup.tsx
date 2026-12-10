import { useState, type FormEvent } from 'react'
import { Building2, LogOut, MapPin, Phone } from 'lucide-react'
import logo from '../assets/logo-steff.png'
import { useAuth } from '../context/AuthContext'
import { friendlyError, supabase } from '../lib/supabase'
import { Spinner } from '../components/ui'

/** Primera vez que entra alguien que se registró con Google: completa los datos de su negocio. */
export default function AccountSetup() {
  const { account, profile, signOut, reloadAccount, reloadSettings } = useAuth()
  const [business, setBusiness] = useState('')
  const [phone, setPhone] = useState(account?.phone ?? '')
  const [city, setCity] = useState(account?.city ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!business.trim()) return setError('Escribe el nombre de tu negocio.')
    setSaving(true)
    setError(null)
    const { error: err } = await supabase.rpc('complete_account_setup', { p_business: business.trim(), p_phone: phone.trim(), p_city: city.trim() })
    if (err) {
      setSaving(false)
      return setError(friendlyError(err))
    }
    await Promise.all([reloadAccount(), reloadSettings()])
    setSaving(false)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <form onSubmit={submit} className="card w-full max-w-md p-8">
        <img src={logo} alt="STEFF" className="mx-auto mb-6 h-auto w-full max-w-[220px]" />
        <h1 className="text-center text-2xl font-extrabold text-navy-900">¡Bienvenido{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}!</h1>
        <p className="mb-6 mt-1 text-center text-sm text-slate-500">Solo falta un paso: cuéntanos de tu negocio.</p>

        <label className="label" htmlFor="setup-business">
          Nombre de tu negocio
        </label>
        <div className="relative mb-4">
          <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input id="setup-business" className="input py-2.5 pl-9" value={business} onChange={(e) => setBusiness(e.target.value)} placeholder="Ej. Estudio Aurora" autoFocus />
        </div>
        <div className="mb-2 grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="setup-phone">
              WhatsApp
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input id="setup-phone" className="input py-2.5 pl-9" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="setup-city">
              Ciudad
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input id="setup-city" className="input py-2.5 pl-9" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
          </div>
        </div>

        {error && <p className="mt-3 rounded-lg bg-red-50 p-2.5 text-sm text-red-700">{error}</p>}

        <button type="submit" className="btn-primary mt-6 w-full py-2.5" disabled={saving}>
          {saving && <Spinner className="h-4 w-4 text-white" />} Empezar
        </button>
        <button type="button" className="mt-3 flex w-full items-center justify-center gap-2 text-sm text-slate-500 hover:text-navy-900" onClick={() => void signOut()}>
          <LogOut className="h-4 w-4" /> Salir
        </button>
      </form>
    </div>
  )
}
