import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { googleEnabled, supabase, usernameToEmail, friendlyError } from '../lib/supabase'
import type { Account, Profile, Settings } from '../lib/types'
import { daysUntil } from '../lib/format'

export interface SubscriptionState {
  planName: string
  expiresOn: string | null
  daysLeft: number | null
  isTrial: boolean
  blocked: boolean
  reason: 'suspendida' | 'vencida' | null
}

export interface SignUpData {
  business: string
  fullName: string
  phone: string
  city: string
  email: string
  password: string
}

interface AuthApi {
  session: Session | null
  profile: Profile | null
  account: Account | null
  subscription: SubscriptionState
  settings: Settings | null
  isAdmin: boolean
  isPlatformAdmin: boolean
  reloadAccount: () => Promise<void>
  ready: boolean
  profileError: string | null
  signIn: (username: string, password: string) => Promise<void>
  /** Crea la cuenta; regresa 'confirmar' si Supabase pide confirmar el correo */
  signUp: (data: SignUpData) => Promise<'listo' | 'confirmar'>
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  reloadSettings: () => Promise<void>
  reloadProfile: () => Promise<void>
}

const AuthCtx = createContext<AuthApi | null>(null)

const DEFAULT_SETTINGS: Settings = {
  id: 1,
  business_name: 'STEFF',
  city: 'Hermosillo, Sonora',
  representative_name: '',
  phone: '',
  email: '',
  address: '',
  whatsapp_country_code: '52',
  updated_at: '',
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [account, setAccount] = useState<Account | null>(null)
  const [ready, setReady] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  const loadProfile = useCallback(async (userId: string | undefined) => {
    if (!userId) {
      setProfile(null)
      return
    }
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
    if (error) {
      setProfileError(friendlyError(error))
      setProfile(null)
      return
    }
    setProfileError(data ? null : 'Tu usuario no tiene un perfil en el sistema. Pide al administrador que lo active.')
    setProfile((data as Profile | null) ?? null)
  }, [])

  const reloadSettings = useCallback(async () => {
    const { data } = await supabase.from('settings').select('*').limit(1).maybeSingle()
    setSettings((data as Settings | null) ?? DEFAULT_SETTINGS)
  }, [])

  const reloadAccount = useCallback(async () => {
    const { data: accountId } = await supabase.rpc('current_account_id')
    if (!accountId) {
      setAccount(null)
      return
    }
    const { data } = await supabase.from('accounts').select('*, plans(id, name, benefits, duration_days)').eq('id', accountId as string).maybeSingle()
    setAccount((data as Account | null) ?? null)
  }, [])

  useEffect(() => {
    let active = true
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return
        setSession(data.session)
        if (data.session) {
          await loadProfile(data.session.user.id)
          await Promise.all([reloadSettings(), reloadAccount()])
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setReady(true)
      })

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (!active) return
      setSession(s)
      if (event === 'SIGNED_OUT') {
        setProfile(null)
        setSettings(null)
        setAccount(null)
      }
      if (event === 'SIGNED_IN' && /[?&](code|error)=/.test(window.location.search)) {
        // Regresó de Google: limpia ?code=… de la dirección
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash || '#/'}`)
      }
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        // Se difiere para no bloquear el callback de Supabase.
        window.setTimeout(() => {
          void loadProfile(s?.user.id)
          void reloadSettings()
          void reloadAccount()
        }, 0)
      }
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [loadProfile, reloadSettings, reloadAccount])

  const signIn = useCallback(
    async (username: string, password: string) => {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: usernameToEmail(username),
        password,
      })
      if (error) throw error
      setSession(data.session)
      await loadProfile(data.user?.id)
      await Promise.all([reloadSettings(), reloadAccount()])
    },
    [loadProfile, reloadSettings, reloadAccount],
  )

  const signUp = useCallback(
    async (d: SignUpData): Promise<'listo' | 'confirmar'> => {
      const { data, error } = await supabase.auth.signUp({
        email: d.email.trim().toLowerCase(),
        password: d.password,
        options: {
          data: { full_name: d.fullName.trim(), business_name: d.business.trim(), phone: d.phone.trim(), city: d.city.trim() },
          emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
        },
      })
      if (error) throw error
      // Supabase regresa un usuario sin identidades cuando el correo ya estaba registrado
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new Error('User already registered')
      }
      if (!data.session) return 'confirmar'
      setSession(data.session)
      await loadProfile(data.user?.id)
      await Promise.all([reloadSettings(), reloadAccount()])
      return 'listo'
    },
    [loadProfile, reloadSettings, reloadAccount],
  )

  const signInWithGoogle = useCallback(async () => {
    // Si Google aún no está activado en Supabase se avisa aquí, en lugar de abrir una página de error
    const enabled = await googleEnabled()
    if (enabled === false) throw new Error('provider is not enabled')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}${window.location.pathname}` },
    })
    if (error) throw error
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
    setAccount(null)
  }, [])

  const reloadProfile = useCallback(async () => {
    await loadProfile(session?.user.id)
  }, [loadProfile, session])

  const subscription = useMemo<SubscriptionState>(() => {
    const isPlatform = !!profile?.is_platform_admin
    const expiresOn = account?.expires_on ?? null
    const daysLeft = expiresOn ? daysUntil(expiresOn) : null
    let reason: SubscriptionState['reason'] = null
    if (account && account.status === 'suspendida') reason = 'suspendida'
    else if (daysLeft !== null && daysLeft < 0) reason = 'vencida'
    return {
      planName: account?.plans?.name ?? (isPlatform ? 'Administrador' : 'Sin plan'),
      expiresOn,
      daysLeft,
      isTrial: !!account?.is_trial,
      blocked: !isPlatform && reason !== null,
      reason,
    }
  }, [account, profile])

  const value = useMemo<AuthApi>(
    () => ({
      session,
      profile,
      account,
      subscription,
      settings,
      // Si aún no se ejecuta 04_suscripciones.sql (no existe la columna), el administrador sigue siendo el dueño.
      isPlatformAdmin: !!profile?.active && (profile.is_platform_admin === undefined ? profile.role === 'admin' : !!profile.is_platform_admin),
      reloadAccount,
      isAdmin: profile?.role === 'admin' && profile.active,
      ready,
      profileError,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
      reloadSettings,
      reloadProfile,
    }),
    [session, profile, account, subscription, settings, ready, profileError, signIn, signUp, signInWithGoogle, signOut, reloadSettings, reloadProfile, reloadAccount],
  )

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthCtx)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}

export function useSettings(): Settings {
  const { settings } = useAuth()
  return settings ?? DEFAULT_SETTINGS
}
