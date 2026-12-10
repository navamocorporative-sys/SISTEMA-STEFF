import { useState, type FormEvent } from 'react'
import { Check, Pencil, Plus, Trash2 } from 'lucide-react'
import { Badge, Checkbox, EmptyState, Field, Modal } from '../../components/ui'
import { supabase, must } from '../../lib/supabase'
import { fmtMoney } from '../../lib/format'
import type { Plan } from '../../lib/types'
import { useToast } from '../../context/ToastContext'
import { useConfirm } from '../../context/ConfirmContext'
import type { AccountRow } from './types'

export default function PlansTab({ plans, accounts, onChanged }: { plans: Plan[]; accounts: AccountRow[]; onChanged: () => void }) {
  const toast = useToast()
  const confirm = useConfirm()
  const [editing, setEditing] = useState<Plan | null>(null)
  const [open, setOpen] = useState(false)

  const usage = (id: string) => accounts.filter((a) => a.plan_id === id && !a.is_mine).length

  // El plan que reciben quienes crean su cuenta solos (con su prueba gratis)
  const makeSignupDefault = async (p: Plan) => {
    try {
      await must(supabase.from('plans').update({ is_signup_default: false }).neq('id', p.id).select('id'))
      await must(supabase.from('plans').update({ is_signup_default: true }).eq('id', p.id).select('id'))
      toast.success(`Los registros nuevos recibirán el plan ${p.name}`)
      onChanged()
    } catch (e) {
      toast.error(e)
    }
  }

  const remove = async (p: Plan) => {
    if (usage(p.id) > 0) return toast.error('Este plan tiene suscriptores. Desactívalo en lugar de eliminarlo, o cámbialos de plan primero.')
    if (!(await confirm({ title: 'Eliminar plan', text: `¿Eliminar el plan "${p.name}"?` }))) return
    try {
      await must(supabase.from('plans').delete().eq('id', p.id).select('id'))
      toast.success('Plan eliminado')
      onChanged()
    } catch (e) {
      toast.error(e)
    }
  }

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button
          className="btn-primary"
          onClick={() => {
            setEditing(null)
            setOpen(true)
          }}
        >
          <Plus className="h-4 w-4" /> Nuevo plan
        </button>
      </div>
      {plans.length === 0 ? (
        <div className="card">
          <EmptyState title="Sin planes" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((p) => (
            <div key={p.id} className={`card flex flex-col p-5 ${p.active ? '' : 'opacity-60'}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-navy-900">{p.name}</h3>
                  <p className="text-sm text-slate-500">{p.description}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {!p.active && <Badge>Inactivo</Badge>}
                  {p.is_signup_default && <Badge tone="green">Registros nuevos</Badge>}
                </div>
              </div>
              <p className="mt-3 font-display text-2xl font-extrabold text-navy-900">
                {Number(p.price) > 0 ? fmtMoney(p.price) : 'Precio por definir'}
                <span className="ml-1 text-sm font-semibold text-slate-500">/ {p.duration_days} días</span>
              </p>
              <ul className="mt-4 flex-1 space-y-1.5">
                {p.benefits.map((b, i) => (
                  <li key={i} className="flex gap-2 text-sm text-slate-700">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    {b}
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <div>
                  <span className="block text-xs text-slate-500">{usage(p.id)} suscriptor(es)</span>
                  {!p.is_signup_default && p.active && (
                    <button className="text-xs font-semibold text-navy-700 hover:underline" onClick={() => void makeSignupDefault(p)}>
                      Usar para registros nuevos
                    </button>
                  )}
                </div>
                <div>
                  <button
                    className="btn-icon"
                    title="Editar"
                    onClick={() => {
                      setEditing(p)
                      setOpen(true)
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button className="btn-icon hover:text-red-600" title="Eliminar" onClick={() => void remove(p)}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <PlanForm open={open} plan={editing} onClose={() => setOpen(false)} onSaved={onChanged} nextSort={plans.length + 1} />
    </div>
  )
}

function PlanForm({ open, plan, onClose, onSaved, nextSort }: { open: boolean; plan: Plan | null; onClose: () => void; onSaved: () => void; nextSort: number }) {
  const toast = useToast()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [benefits, setBenefits] = useState('')
  const [price, setPrice] = useState('')
  const [days, setDays] = useState('30')
  const [active, setActive] = useState(true)
  const [saving, setSaving] = useState(false)
  const [lastKey, setLastKey] = useState<string | null>(null)
  const key = open ? plan?.id ?? 'new' : null
  if (key !== lastKey) {
    setLastKey(key)
    if (open) {
      setName(plan?.name ?? '')
      setDescription(plan?.description ?? '')
      setBenefits((plan?.benefits ?? []).join('\n'))
      setPrice(plan ? String(plan.price) : '')
      setDays(plan ? String(plan.duration_days) : '30')
      setActive(plan?.active ?? true)
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const d = Number(days)
    const pr = Number(price || 0)
    if (!name.trim()) return toast.error('Escribe el nombre del plan.')
    if (!Number.isInteger(d) || d <= 0) return toast.error('La duración debe ser un número de días mayor a cero.')
    if (!Number.isFinite(pr) || pr < 0) return toast.error('El precio no es válido.')
    setSaving(true)
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        benefits: benefits
          .split('\n')
          .map((b) => b.trim())
          .filter(Boolean),
        price: pr,
        duration_days: d,
        active,
      }
      if (plan) await must(supabase.from('plans').update(payload).eq('id', plan.id).select('id').single())
      else await must(supabase.from('plans').insert({ ...payload, sort: nextSort }).select('id').single())
      toast.success('Plan guardado')
      onSaved()
      onClose()
    } catch (err) {
      toast.error(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={plan ? 'Editar plan' : 'Nuevo plan'}
      size="sm"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn-primary" type="submit" form="plan-form" disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="plan-form" onSubmit={submit} className="space-y-4">
        <Field label="Nombre" required>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Descripción corta">
          <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Precio">
            <input className="input" type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label="Duración (días)">
            <input className="input" type="number" min="1" value={days} onChange={(e) => setDays(e.target.value)} />
          </Field>
        </div>
        <Field label="Beneficios" hint="Uno por línea">
          <textarea className="input min-h-[110px]" value={benefits} onChange={(e) => setBenefits(e.target.value)} />
        </Field>
        <Checkbox checked={active} onChange={setActive} label="Plan activo (disponible para asignar)" />
      </form>
    </Modal>
  )
}
