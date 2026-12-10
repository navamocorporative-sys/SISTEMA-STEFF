import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, AlertTriangle, CalendarDays, Clock, Gift, Users } from 'lucide-react'
import { Card, EmptyState, ErrorBlock, LoadingBlock, StatCard } from '../../components/ui'
import { useQuery } from '../../hooks/useQuery'
import { supabase } from '../../lib/supabase'
import { fmtDate } from '../../lib/format'
import type { AccountRow, UsageData } from './types'
import { accountState } from './util'

const BAR = '#5b52e9'
const GRID = '#e2e8f0'
const AXIS = '#64748b'

function ChartTooltip({ active, payload, label, unit = 'veces' }: { active?: boolean; payload?: { value: number }[]; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-slate-800">{label}</p>
      <p className="text-slate-500">
        {payload[0].value.toLocaleString('es-MX')} {unit}
      </p>
    </div>
  )
}

function HBar({ data, unit }: { data: { name: string; count: number }[]; unit?: string }) {
  const rows = data.slice(0, 10)
  if (!rows.length) return <EmptyState title="Sin datos todavía" text="Las gráficas se llenan conforme tus suscriptores usan el sistema." />
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, rows.length * 34 + 20)}>
      <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 40, top: 4, bottom: 4 }} barCategoryGap={6}>
        <CartesianGrid horizontal={false} stroke={GRID} />
        <XAxis type="number" allowDecimals={false} tick={{ fill: AXIS, fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="name" width={150} tick={{ fill: '#334155', fontSize: 12 }} axisLine={false} tickLine={false} />
        <Tooltip cursor={{ fill: 'rgba(91,82,233,0.06)' }} content={<ChartTooltip unit={unit} />} />
        <Bar dataKey="count" fill={BAR} radius={[0, 4, 4, 0]} maxBarSize={22}>
          <LabelList dataKey="count" position="right" fill="#334155" fontSize={11} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export default function OverviewTab({ accounts }: { accounts: AccountRow[] }) {
  const [days, setDays] = useState(30)
  const q = useQuery(async () => {
    const { data, error } = await supabase.rpc('platform_usage', { p_days: days })
    if (error) throw error
    return data as UsageData
  }, [days])

  const subs = accounts.filter((a) => !a.is_mine)
  const kpi = useMemo(() => {
    const states = subs.map((a) => accountState(a))
    return {
      total: subs.length,
      activas: states.filter((s) => s === 'activa' || s === 'prueba' || s === 'por_vencer').length,
      prueba: states.filter((s) => s === 'prueba').length,
      porVencer: states.filter((s) => s === 'por_vencer').length,
      vencidas: states.filter((s) => s === 'vencida' || s === 'suspendida').length,
      eventos: subs.reduce((s, a) => s + Number(a.events_count), 0),
      registros30: subs.filter((a) => a.signup_source && a.signup_source !== 'admin' && Date.now() - new Date(a.created_at).getTime() < 30 * 86_400_000).length,
    }
  }, [subs])

  const byDay = useMemo(
    () => (q.data?.by_day ?? []).map((d) => ({ name: fmtDate(d.day, 'd MMM'), count: d.count })),
    [q.data],
  )

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Suscriptores" value={kpi.total} icon={<Users className="h-5 w-5" />} hint={`${kpi.registros30} se registraron solos (30 días)`} />
        <StatCard label="Con acceso" value={kpi.activas} icon={<Activity className="h-5 w-5" />} tone="green" />
        <StatCard label="En prueba gratis" value={kpi.prueba} icon={<Gift className="h-5 w-5" />} tone="blue" />
        <StatCard label="Vencen en 7 días" value={kpi.porVencer} icon={<Clock className="h-5 w-5" />} tone="amber" />
        <StatCard label="Vencidas o suspendidas" value={kpi.vencidas} icon={<AlertTriangle className="h-5 w-5" />} tone="red" />
        <StatCard label="Eventos registrados" value={kpi.eventos} icon={<CalendarDays className="h-5 w-5" />} hint="De tus suscriptores" />
      </div>

      <div className="flex items-center justify-end gap-2">
        <span className="text-sm text-slate-500">Periodo:</span>
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`rounded-md px-3 py-1.5 text-sm font-semibold transition ${days === d ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500'}`}
            >
              {d} días
            </button>
          ))}
        </div>
      </div>

      {q.loading && !q.data ? (
        <LoadingBlock />
      ) : q.error || !q.data ? (
        <ErrorBlock message={q.error ?? 'Error'} onRetry={q.reload} />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Card title="Módulos más usados (visitas)">
            <HBar data={q.data.by_module} unit="visitas" />
          </Card>
          <Card title="Lo que más hacen en el sistema">
            <HBar data={q.data.by_action} />
          </Card>
          <Card title="Actividad diaria (todas las cuentas)">
            {byDay.length === 0 ? (
              <EmptyState title="Sin actividad en este periodo" />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={byDay} margin={{ left: -10, right: 16, top: 8, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={GRID} />
                  <XAxis dataKey="name" tick={{ fill: AXIS, fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={20} />
                  <YAxis allowDecimals={false} tick={{ fill: AXIS, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip unit="acciones" />} cursor={{ stroke: '#94a3b8', strokeDasharray: '3 3' }} />
                  <Line type="monotone" dataKey="count" stroke={BAR} strokeWidth={2} dot={byDay.length < 20 ? { r: 4, fill: BAR, stroke: '#fff', strokeWidth: 2 } : false} activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Card>
          <Card title="Actividad por suscriptor">
            <HBar data={q.data.by_account} unit="acciones" />
          </Card>
          <Card title="Eventos registrados por suscriptor" className="xl:col-span-2">
            <HBar data={q.data.events_by_account} unit="eventos" />
          </Card>
        </div>
      )}
    </div>
  )
}
