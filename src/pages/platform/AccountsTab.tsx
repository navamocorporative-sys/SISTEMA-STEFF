import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Eye, MessageCircle, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { Badge, Card, Checkbox, EmptyState, ErrorBlock, Field, InfoRow, LoadingBlock, Modal, SearchInput, StatCard } from '../../components/ui'
import { useQuery } from '../../hooks/useQuery'
import { supabase } from '../../lib/supabase'
import { EVENT_STATUS, optionLabel, optionTone } from '../../lib/constants'
import { daysUntil, fmtDate, fmtDateTime, fmtMoney, todayISO } from '../../lib/format'
import { openWhatsApp } from '../../lib/whatsapp'
import type { EventStatus, Plan } from '../../lib/types'
import { useToast } from '../../context/ToastContext'
import type { AccountRow, NameCount } from './types'
import { accountState, addDaysISO, daysFromToday, STATE_LABEL } from './util'

export default function AccountsTab({ accounts, plans, onChanged }: { accounts: AccountRow[]; plans: Plan[]; onChanged: () => void }) {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<AccountRow | null>(null)
  const [viewing, setViewing] = useState<AccountRow | null>(null)
  const [deleting, setDeleting] = useState<AccountRow | null>(null)

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase()
    const list = [...accounts].sort((a, b) => Number(b.is_mine) - Number(a.is_mine) || a.name.localeCompare(b.name))
    return s ? list.filter((a) => `${a.name} ${a.owner_username ?? ''} ${a.phone} ${a.city}`.toLowerCase().includes(s)) : list
  }, [accounts, search])

  const save = async (a: AccountRow, patch: Partial<Pick<AccountRow, 'status' | 'expires_on'>>, msg: string) => {
    const { error } = await supabase.rpc('platform_update_account', {
      p_id: a.id,
      p_name: a.name,
      p_plan: a.plan_id,
      p_status: patch.status ?? a.status,
      p_expires: patch.expires_on !== undefined ? patch.expires_on : a.expires_on,
      p_trial: a.is_trial,
      p_phone: a.phone,
      p_email: a.email,
      p_city: a.city,
      p_notes: a.notes,
    })
    if (error) return toast.error(error)
    toast.success(msg)
    onChanged()
  }

  return (
    <div>
      <div className="card">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput value={search} onChange={setSearch} placeholder="Negocio, usuario, teléfono…" />
          <button className="btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Nuevo suscriptor
          </button>
        </div>
        {rows.length === 0 ? (
          <EmptyState title="Aún no tienes suscriptores" text="Crea la cuenta de tu primer suscriptor: tendrá su propio sistema separado." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Negocio</th>
                  <th>Plan</th>
                  <th>Estatus</th>
                  <th>Vence</th>
                  <th className="text-center">Usuarios</th>
                  <th className="text-center">Equipo</th>
                  <th className="text-center">Eventos</th>
                  <th>Última actividad</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => {
                  const st = accountState(a)
                  const d = a.expires_on ? daysUntil(a.expires_on) : null
                  return (
                    <tr key={a.id}>
                      <td>
                        <button className="text-left" onClick={() => setViewing(a)}>
                          <p className="flex flex-wrap items-center gap-1.5 font-semibold text-navy-900 hover:underline">
                            {a.name}
                            {!a.is_mine && <SourceBadge source={a.signup_source} />}
                            {a.needs_setup && <Badge tone="amber">Sin completar datos</Badge>}
                          </p>
                          <p className="text-xs text-slate-400">
                            {a.owner_username ? (a.owner_username.includes('@') ? a.owner_username : `Usuario: ${a.owner_username}`) : ''}
                            {a.phone ? ` · ${a.phone}` : ''}
                          </p>
                        </button>
                      </td>
                      <td>{a.plan_name ?? '—'}</td>
                      <td>
                        <Badge tone={STATE_LABEL[st].tone}>{STATE_LABEL[st].label}</Badge>
                      </td>
                      <td className="whitespace-nowrap text-sm">
                        {a.is_mine ? '—' : a.expires_on ? (
                          <>
                            {fmtDate(a.expires_on)}
                            <span className={`block text-xs ${d !== null && d < 0 ? 'text-red-600' : d !== null && d <= 7 ? 'text-amber-700' : 'text-slate-400'}`}>
                              {d !== null && d < 0 ? `Venció hace ${Math.abs(d)} día(s)` : `${d} día(s)`}
                            </span>
                          </>
                        ) : (
                          'Sin vencimiento'
                        )}
                        {!a.is_mine && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {[-30, -7, 7, 30].map((n) => (
                              <button
                                key={n}
                                className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ring-1 transition ${n < 0 ? 'text-red-700 ring-red-200 hover:bg-red-50' : 'text-emerald-700 ring-emerald-200 hover:bg-emerald-50'}`}
                                title={n < 0 ? `Quitar ${-n} días` : `Agregar ${n} días`}
                                onClick={() =>
                                  void save(a, { expires_on: addDaysISO(a.expires_on, n) }, n < 0 ? `Se quitaron ${-n} días` : `Se agregaron ${n} días`)
                                }
                              >
                                {n > 0 ? `+${n}` : n}
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="text-center">{a.users_count}</td>
                      <td className="text-center">{a.staff_count}</td>
                      <td className="text-center">{a.events_count}</td>
                      <td className="text-xs text-slate-500">{a.last_activity ? fmtDateTime(a.last_activity) : 'Sin actividad'}</td>
                      <td className="whitespace-nowrap text-right">
                        <button className="btn-icon" title="Ver información" onClick={() => setViewing(a)}>
                          <Eye className="h-4 w-4" />
                        </button>
                        {!a.is_mine && (
                          <>
                            {a.status === 'activa' ? (
                              <button className="btn-icon hover:text-red-600" title="Quitar acceso" onClick={() => void save(a, { status: 'suspendida' }, 'Acceso suspendido')}>
                                <Pause className="h-4 w-4" />
                              </button>
                            ) : (
                              <button className="btn-icon hover:text-emerald-600" title="Dar acceso" onClick={() => void save(a, { status: 'activa' }, 'Acceso activado')}>
                                <Play className="h-4 w-4" />
                              </button>
                            )}
                            <button className="btn-icon" title="Editar suscripción" onClick={() => setEditing(a)}>
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button className="btn-icon hover:text-red-600" title="Eliminar suscriptor" onClick={() => setDeleting(a)}>
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <CreateAccountModal open={createOpen} onClose={() => setCreateOpen(false)} plans={plans} onSaved={onChanged} />
      {editing && <EditAccountModal account={editing} plans={plans} onClose={() => setEditing(null)} onSaved={onChanged} />}
      {viewing && <AccountDetail account={viewing} onClose={() => setViewing(null)} />}
      {deleting && <DeleteAccountModal account={deleting} onClose={() => setDeleting(null)} onDeleted={onChanged} />}
    </div>
  )
}

function CreateAccountModal({ open, onClose, plans, onSaved }: { open: boolean; onClose: () => void; plans: Plan[]; onSaved: () => void }) {
  const toast = useToast()
  const [business, setBusiness] = useState('')
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [city, setCity] = useState('')
  const [planId, setPlanId] = useState('')
  const [days, setDays] = useState('90')
  const [trial, setTrial] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setBusiness('')
    setFullName('')
    setUsername('')
    setPassword('')
    setPhone('')
    setEmail('')
    setCity('')
    setPlanId(plans.find((p) => p.active)?.id ?? '')
    setDays('90')
    setTrial(true)
  }, [open, plans])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const u = username.trim().toLowerCase()
    const n = Number(days)
    if (!business.trim()) return toast.error('Escribe el nombre del negocio.')
    if (!/^[a-z0-9._-]{3,30}$/.test(u)) return toast.error('El usuario debe tener de 3 a 30 caracteres: letras, números, punto o guion (sin espacios).')
    if (password.length < 8) return toast.error('La contraseña debe tener al menos 8 caracteres.')
    if (!Number.isInteger(n) || n <= 0) return toast.error('Los días deben ser un número mayor a cero.')
    setSaving(true)
    const { error } = await supabase.rpc('platform_create_account', {
      p_business: business.trim(),
      p_username: u,
      p_password: password,
      p_full_name: fullName.trim(),
      p_phone: phone.trim(),
      p_email: email.trim(),
      p_city: city.trim(),
      p_plan: planId || null,
      p_days: n,
      p_trial: trial,
    })
    setSaving(false)
    if (error) return toast.error(error)
    toast.success(`Suscriptor "${business.trim()}" creado. Usuario: ${u}`)
    onSaved()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nuevo suscriptor"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn-primary" type="submit" form="new-account" disabled={saving}>
            {saving ? 'Creando…' : 'Crear suscriptor'}
          </button>
        </>
      }
    >
      <form id="new-account" onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nombre del negocio" required className="sm:col-span-2">
          <input className="input" value={business} onChange={(e) => setBusiness(e.target.value)} />
        </Field>
        <Field label="Nombre del dueño">
          <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field label="Teléfono / WhatsApp">
          <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <Field label="Correo">
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Ciudad">
          <input className="input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Hermosillo, Sonora" />
        </Field>
        <div className="rounded-lg border border-dashed border-navy-200 bg-navy-50/40 p-3 sm:col-span-2">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-navy-700">Acceso al sistema (administrador del negocio)</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Usuario" required hint="Sin espacios. Con este entra al sistema.">
              <input className="input" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)} />
            </Field>
            <Field label="Contraseña" required hint="Mínimo 8 caracteres">
              <input className="input" type="text" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
          </div>
        </div>
        <Field label="Plan">
          <select className="input" value={planId} onChange={(e) => setPlanId(e.target.value)}>
            <option value="">— Sin plan —</option>
            {plans
              .filter((p) => p.active)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Días de acceso" hint="90 días = 3 meses">
          <input className="input" type="number" min="1" value={days} onChange={(e) => setDays(e.target.value)} />
        </Field>
        <div className="sm:col-span-2">
          <Checkbox checked={trial} onChange={setTrial} label="Es periodo de prueba gratis" />
        </div>
      </form>
    </Modal>
  )
}

function EditAccountModal({ account, plans, onClose, onSaved }: { account: AccountRow; plans: Plan[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const [name, setName] = useState(account.name)
  const [planId, setPlanId] = useState(account.plan_id ?? '')
  const [status, setStatus] = useState(account.status)
  const [expires, setExpires] = useState(account.expires_on ?? '')
  const [trial, setTrial] = useState(account.is_trial)
  const [phone, setPhone] = useState(account.phone)
  const [email, setEmail] = useState(account.email)
  const [city, setCity] = useState(account.city)
  const [notes, setNotes] = useState(account.notes)
  const [saving, setSaving] = useState(false)

  const addDays = (n: number) => setExpires(addDaysISO(expires || null, n))
  const shiftFromToday = (n: number) => {
    const t = new Date()
    t.setDate(t.getDate() + n)
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
  }
  const applyPlan = () => {
    const p = plans.find((x) => x.id === planId)
    if (p) {
      setExpires(addDaysISO(expires || null, p.duration_days))
      setTrial(false)
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const { error } = await supabase.rpc('platform_update_account', {
      p_id: account.id,
      p_name: name,
      p_plan: planId || null,
      p_status: status,
      p_expires: expires || null,
      p_trial: trial,
      p_phone: phone,
      p_email: email,
      p_city: city,
      p_notes: notes,
    })
    setSaving(false)
    if (error) return toast.error(error)
    toast.success('Suscripción actualizada')
    onSaved()
    onClose()
  }

  const selectedPlan = plans.find((p) => p.id === planId)

  return (
    <Modal
      open
      onClose={onClose}
      title={`Suscripción · ${account.name}`}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn-primary" type="submit" form="edit-account" disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="edit-account" onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nombre del negocio" className="sm:col-span-2">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Plan">
          <select className="input" value={planId} onChange={(e) => setPlanId(e.target.value)}>
            <option value="">— Sin plan —</option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.active ? '' : ' (inactivo)'}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Acceso">
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value as AccountRow['status'])}>
            <option value="activa">Activo (puede entrar)</option>
            <option value="suspendida">Suspendido (sin acceso)</option>
          </select>
        </Field>
        <Field label="Vence el" hint="Vacío = sin vencimiento">
          <input className="input" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
        </Field>
        <Field label="Días restantes" hint="Escribe los días que quieres que le queden">
          <input
            className="input"
            type="number"
            value={expires ? String(daysFromToday(expires)) : ''}
            placeholder="Sin vencimiento"
            onChange={(e) => {
              const v = e.target.value
              if (v === '') return setExpires('')
              const n = Number(v)
              if (Number.isFinite(n)) setExpires(shiftFromToday(Math.round(n)))
            }}
          />
        </Field>
        <div className="sm:col-span-2">
          <span className="label">Agregar o quitar días</span>
          <div className="flex flex-wrap gap-2">
            {[-30, -7, -1].map((n) => (
              <button key={n} type="button" className="btn btn-sm border border-red-200 bg-red-50 text-red-700 hover:bg-red-100" onClick={() => addDays(n)}>
                {n} {n === -1 ? 'día' : 'días'}
              </button>
            ))}
            {[1, 7, 30, 90, 365].map((n) => (
              <button key={n} type="button" className="btn btn-sm border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100" onClick={() => addDays(n)}>
                +{n} {n === 1 ? 'día' : 'días'}
              </button>
            ))}
            {selectedPlan && (
              <button type="button" className="btn-ghost btn-sm" onClick={applyPlan}>
                + {selectedPlan.duration_days} días del plan
              </button>
            )}
          </div>
        </div>
        <div className="sm:col-span-2">
          <Checkbox checked={trial} onChange={setTrial} label="Es periodo de prueba gratis" />
        </div>
        <Field label="Teléfono">
          <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <Field label="Correo">
          <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Ciudad" className="sm:col-span-2">
          <input className="input" value={city} onChange={(e) => setCity(e.target.value)} />
        </Field>
        <Field label="Notas internas" className="sm:col-span-2">
          <textarea className="input min-h-[70px]" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {expires && expires < todayISO() && status === 'activa' && (
          <p className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800 sm:col-span-2">La fecha ya pasó: el suscriptor no podrá entrar hasta que agregues tiempo.</p>
        )}
      </form>
    </Modal>
  )
}

interface Detail {
  users: { id: string; username: string; full_name: string; role: string; active: boolean; created_at: string }[]
  staff: { id: string; full_name: string; phone: string; roles: string[]; status: string }[]
  events: { id: string; project_number: string; event_type: string; event_date: string; status: EventStatus; place: string; client: string | null; total: number }[]
  usage: NameCount[]
  actions: NameCount[]
  counts: { clients: number; contracts: number; deliveries_pending: number; equipment: number }
}

function AccountDetail({ account, onClose }: { account: AccountRow; onClose: () => void }) {
  const q = useQuery(async () => {
    const { data, error } = await supabase.rpc('platform_account_detail', { p_id: account.id })
    if (error) throw error
    return data as Detail
  }, [account.id])
  const st = accountState(account)

  return (
    <Modal open onClose={onClose} title={account.name} size="xl">
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Badge tone={STATE_LABEL[st].tone}>{STATE_LABEL[st].label}</Badge>
        <span className="text-sm text-slate-500">
          Plan {account.plan_name ?? '—'} · Cliente desde {fmtDate(account.created_at.slice(0, 10))}
          {account.expires_on ? ` · Vence ${fmtDate(account.expires_on)}` : ''}
        </span>
        {account.phone && (
          <button className="btn-whatsapp btn-sm ml-auto" onClick={() => openWhatsApp(account.phone, `Hola ${account.name}, `)}>
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </button>
        )}
      </div>
      {q.loading && !q.data ? (
        <LoadingBlock />
      ) : q.error || !q.data ? (
        <ErrorBlock message={q.error ?? 'Error'} onRetry={q.reload} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatCard label="Eventos" value={q.data.events.length} />
            <StatCard label="Clientes" value={q.data.counts.clients} />
            <StatCard label="Contratos" value={q.data.counts.contracts} />
            <StatCard label="Entregas pendientes" value={q.data.counts.deliveries_pending} tone="amber" />
            <StatCard label="Equipo humano" value={q.data.staff.length} />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card title="Datos del suscriptor">
              <dl className="divide-y divide-slate-100">
                <InfoRow label="Dueño">{account.owner_name}</InfoRow>
                <InfoRow label="Correo de acceso">{account.owner_email && !account.owner_email.endsWith('@steff.app') ? account.owner_email : account.owner_username}</InfoRow>
                <InfoRow label="Cómo llegó">
                  {account.signup_source === 'google' ? 'Se registró con Google' : account.signup_source === 'registro' ? 'Se registró con su correo' : 'Lo creaste tú'}
                </InfoRow>
                <InfoRow label="Teléfono">{account.phone}</InfoRow>
                <InfoRow label="Correo">{account.email}</InfoRow>
                <InfoRow label="Ciudad">{account.city}</InfoRow>
                <InfoRow label="Notas">{account.notes}</InfoRow>
              </dl>
            </Card>
            <Card title="Lo que más usa" bodyClass="p-0">
              {q.data.usage.length === 0 && q.data.actions.length === 0 ? (
                <p className="p-5 text-sm text-slate-500">Todavía no hay actividad registrada.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {[...q.data.usage.map((u) => ({ ...u, kind: 'Módulo' })), ...q.data.actions.map((u) => ({ ...u, kind: 'Acción' }))]
                    .sort((a, b) => b.count - a.count)
                    .slice(0, 10)
                    .map((u) => (
                      <li key={`${u.kind}-${u.name}`} className="flex items-center justify-between px-5 py-2 text-sm">
                        <span>
                          <span className="mr-2 text-xs text-slate-400">{u.kind}</span>
                          {u.name}
                        </span>
                        <span className="font-semibold text-navy-900">{u.count}</span>
                      </li>
                    ))}
                </ul>
              )}
            </Card>
            <Card title={`Usuarios del sistema (${q.data.users.length})`} bodyClass="p-0">
              <table className="table-base">
                <tbody>
                  {q.data.users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <p className="font-mono text-sm font-semibold">{u.username}</p>
                        <p className="text-xs text-slate-400">{u.full_name}</p>
                      </td>
                      <td>{u.role === 'admin' ? 'Administrador' : 'Colaborador'}</td>
                      <td>{u.active ? <Badge tone="green">Activo</Badge> : <Badge tone="red">Desactivado</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <Card title={`Equipo humano (${q.data.staff.length})`} bodyClass="p-0">
              {q.data.staff.length === 0 ? (
                <p className="p-5 text-sm text-slate-500">No ha registrado personal.</p>
              ) : (
                <table className="table-base">
                  <tbody>
                    {q.data.staff.map((s) => (
                      <tr key={s.id}>
                        <td className="font-medium">{s.full_name}</td>
                        <td className="text-xs text-slate-500">{(s.roles ?? []).join(', ') || '—'}</td>
                        <td className="text-xs">{s.phone || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          </div>
          <Card title={`Eventos (${q.data.events.length})`} bodyClass="p-0">
            {q.data.events.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No ha registrado eventos.</p>
            ) : (
              <div className="max-h-96 overflow-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Evento</th>
                      <th>Cliente</th>
                      <th>Lugar</th>
                      <th className="text-right">Venta</th>
                      <th>Estatus</th>
                    </tr>
                  </thead>
                  <tbody>
                    {q.data.events.map((e) => (
                      <tr key={e.id}>
                        <td className="whitespace-nowrap">{fmtDate(e.event_date)}</td>
                        <td>
                          {e.event_type}
                          <span className="block font-mono text-xs text-slate-400">{e.project_number}</span>
                        </td>
                        <td>{e.client ?? '—'}</td>
                        <td className="max-w-[200px] truncate">{e.place || '—'}</td>
                        <td className="text-right">{fmtMoney(e.total)}</td>
                        <td>
                          <Badge tone={optionTone(EVENT_STATUS, e.status)}>{optionLabel(EVENT_STATUS, e.status)}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </Modal>
  )
}

function SourceBadge({ source }: { source?: AccountRow['signup_source'] }) {
  if (source === 'google') return <Badge tone="blue">Google</Badge>
  if (source === 'registro') return <Badge tone="green">Se registró solo</Badge>
  return null
}

function DeleteAccountModal({ account, onClose, onDeleted }: { account: AccountRow; onClose: () => void; onDeleted: () => void }) {
  const toast = useToast()
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const ok = typed.trim().toLowerCase() === account.name.trim().toLowerCase()

  const remove = async () => {
    if (!ok) return
    setBusy(true)
    const { error } = await supabase.rpc('platform_delete_account', { p_id: account.id })
    setBusy(false)
    if (error) return toast.error(error)
    toast.success(`Se eliminó "${account.name}"`)
    onDeleted()
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Eliminar suscriptor"
      size="sm"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn-danger" onClick={() => void remove()} disabled={!ok || busy}>
            <Trash2 className="h-4 w-4" /> {busy ? 'Eliminando…' : 'Eliminar para siempre'}
          </button>
        </>
      }
    >
      <div className="space-y-4 text-sm text-slate-700">
        <p>
          Se borrará para siempre <b>{account.name}</b>: sus {account.events_count} evento(s), {account.clients_count} cliente(s), {account.contracts_count} contrato(s), su equipo,
          finanzas y los {account.users_count} usuario(s) con los que entran. <b>No se puede deshacer.</b>
        </p>
        <p className="rounded-lg bg-amber-50 p-3 text-amber-800">Si solo quieres que ya no entre, mejor usa el botón de pausa (Quitar acceso): así su información se conserva.</p>
        <Field label={`Para confirmar, escribe: ${account.name}`}>
          <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
        </Field>
      </div>
    </Modal>
  )
}
