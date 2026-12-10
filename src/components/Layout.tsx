import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  CalendarDays,
  FileSignature,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  PackageCheck,
  Settings,
  Truck,
  Crown,
  Compass,
  MessageSquareHeart,
  Users,
  UsersRound,
  Wallet,
  X,
} from 'lucide-react'
import logoWhite from '../assets/logo-steff-blanco.png'
import { useAuth } from '../context/AuthContext'
import { Avatar } from './ui'
import SteffButton from './SteffButton'
import { FeedbackProvider, useFeedback } from './Feedback'
import { TourProvider, useTour } from './Tour'
import { moduleName, track } from '../lib/usage'

const NAV = [
  { to: '/', label: 'Inicio', icon: LayoutDashboard, end: true, admin: false },
  { to: '/eventos', label: 'Eventos', icon: CalendarDays, end: false, admin: false },
  { to: '/contratos', label: 'Contratos', icon: FileSignature, end: false, admin: false },
  { to: '/entregas', label: 'Entregas', icon: PackageCheck, end: false, admin: false },
  { to: '/finanzas', label: 'Finanzas', icon: Wallet, end: false, admin: true },
  { to: '/proveedores', label: 'Proveedores', icon: Truck, end: false, admin: true },
  { to: '/clientes', label: 'Clientes', icon: Users, end: false, admin: false },
  { to: '/publicidad', label: 'Publicidad', icon: Megaphone, end: false, admin: false },
  { to: '/configuracion', label: 'Configuración', icon: Settings, end: false, admin: false },
]

const PLATFORM_NAV = { to: '/suscriptores', label: 'Suscriptores', icon: Crown, end: false }

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { profile, isAdmin, isPlatformAdmin, signOut, subscription, settings, account } = useAuth()
  const feedback = useFeedback()
  const tour = useTour()
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-center px-6 pb-6 pt-7">
        <img src={logoWhite} alt="STEFF" className="h-auto w-full max-w-[190px]" />
      </div>
      {!isPlatformAdmin && (
        <div className="mx-3 mb-4 rounded-lg bg-white/5 px-3 py-2.5">
          <p className="truncate text-sm font-semibold text-white">{settings?.business_name || account?.name}</p>
          <p className="text-xs text-navy-200">
            Plan {subscription.planName}
            {subscription.isTrial ? ' (prueba)' : ''}
            {subscription.daysLeft !== null ? ` · ${subscription.daysLeft} día${subscription.daysLeft === 1 ? '' : 's'}` : ''}
          </p>
        </div>
      )}
      <nav className="scrollbar-thin flex-1 space-y-1 overflow-y-auto px-3">
        {isPlatformAdmin && (
          <NavLink
            to={PLATFORM_NAV.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `mb-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                isActive ? 'bg-white text-navy-900 shadow-sm' : 'bg-white/10 text-white hover:bg-white/15'
              }`
            }
          >
            <PLATFORM_NAV.icon className="h-[18px] w-[18px]" />
            {PLATFORM_NAV.label}
          </NavLink>
        )}
        {!isPlatformAdmin && (
          <NavLink
            to="/contratar-equipo"
            data-tour="steff-equipo"
            onClick={onNavigate}
            className={({ isActive }) =>
              `mb-3 flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-bold shadow-sm transition ${
                isActive ? 'bg-white text-emerald-700 ring-2 ring-emerald-400' : 'bg-emerald-500 text-white hover:bg-emerald-400'
              }`
            }
          >
            <UsersRound className="h-5 w-5" />
            Contratar equipo para evento
          </NavLink>
        )}
        {NAV.filter((n) => !n.admin || isAdmin).map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            data-tour={`nav-${n.label === 'Configuración' ? 'configuracion' : n.label.toLowerCase()}`}
            end={n.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                isActive ? 'bg-white text-navy-900 shadow-sm' : 'text-navy-100 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <n.icon className="h-[18px] w-[18px]" />
            {n.label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-2 px-3 pb-3">
        {!isPlatformAdmin && <SteffButton kind="rapido" size="sm" className="w-full" label="WhatsApp rápido" />}
        <button
          className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-navy-100 transition hover:bg-white/10 hover:text-white"
          onClick={() => {
            onNavigate?.()
            tour.start()
          }}
        >
          <Compass className="h-4 w-4" /> Recorrido guiado
        </button>
        {!isPlatformAdmin && (
          <button
            data-tour="opinion"
            className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-navy-100 transition hover:bg-white/10 hover:text-white"
            onClick={() => {
              onNavigate?.()
              feedback.open()
            }}
          >
            <MessageSquareHeart className="h-4 w-4" /> Danos tu opinión
          </button>
        )}
      </div>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <Avatar name={profile?.full_name || profile?.username || 'U'} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{profile?.full_name || profile?.username}</p>
            <p className="text-xs text-navy-200">{isAdmin ? 'Administrador' : 'Colaborador'}</p>
          </div>
          <button className="rounded-lg p-2 text-navy-200 transition hover:bg-white/10 hover:text-white" title="Cerrar sesión" onClick={() => void signOut()}>
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Layout() {
  return (
    <FeedbackProvider>
      <TourProvider>
        <LayoutInner />
      </TourProvider>
    </FeedbackProvider>
  )
}

function LayoutInner() {
  const [open, setOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
    track('page', moduleName(location.pathname))
  }, [location.pathname])

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-gradient-to-b from-navy-900 to-navy-950 lg:block">
        <SidebarContent />
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between bg-navy-900 px-4 py-3 lg:hidden">
        <img src={logoWhite} alt="STEFF" className="h-9 w-auto" />
        <button className="rounded-lg p-2 text-white hover:bg-white/10" onClick={() => setOpen(true)} aria-label="Abrir menú">
          <Menu className="h-6 w-6" />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/60" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-gradient-to-b from-navy-900 to-navy-950 shadow-2xl">
            <button className="absolute right-3 top-3 rounded-lg p-2 text-white hover:bg-white/10" onClick={() => setOpen(false)} aria-label="Cerrar menú">
              <X className="h-5 w-5" />
            </button>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
