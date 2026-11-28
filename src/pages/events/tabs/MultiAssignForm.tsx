import { useMemo, useState, type FormEvent } from 'react'
import { AlertTriangle, Plus, Trash2 } from 'lucide-react'
import { Modal } from '../../../components/ui'
import Combobox from '../../../components/Combobox'
import { supabase, must } from '../../../lib/supabase'
import { STAFF_ROLES } from '../../../lib/constants'
import type { AssignmentWithStaff, Staff } from '../../../lib/types'
import { useAuth } from '../../../context/AuthContext'
import { useToast } from '../../../context/ToastContext'

interface Row {
  key: number
  staffId: string | null
  role: string
  payment: string
}

let seq = 0
const newRow = (): Row => ({ key: ++seq, staffId: null, role: '', payment: '' })

/** Asignar varias personas del equipo a un evento en un solo paso. */
export default function MultiAssignForm({
  open,
  onClose,
  eventId,
  staff,
  existing,
  busyMap,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  eventId: string
  staff: Staff[]
  existing: AssignmentWithStaff[]
  busyMap: Map<string, string[]>
  onSaved: () => void
}) {
  const toast = useToast()
  const { isAdmin } = useAuth()
  const [rows, setRows] = useState<Row[]>([newRow()])
  const [saving, setSaving] = useState(false)
  const [lastOpen, setLastOpen] = useState(false)

  if (open !== lastOpen) {
    setLastOpen(open)
    if (open) setRows([newRow(), newRow(), newRow()])
  }

  const items = useMemo(
    () =>
      staff
        .filter((s) => s.status !== 'inactivo')
        .map((s) => ({
          id: s.id,
          label: s.full_name,
          sub: [s.roles.join(', '), busyMap.has(s.id) ? `⚠ Ocupado: ${busyMap.get(s.id)?.join(', ')}` : 'Disponible'].filter(Boolean).join(' · '),
        })),
    [staff, busyMap],
  )

  const update = (key: number, patch: Partial<Row>) =>
    setRows((rs) =>
      rs.map((r) => {
        if (r.key !== key) return r
        const next = { ...r, ...patch }
        // Al elegir a la persona, propone su función principal.
        if (patch.staffId && !r.role) {
          const s = staff.find((x) => x.id === patch.staffId)
          if (s?.roles[0]) next.role = s.roles[0]
        }
        return next
      }),
    )

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const filled = rows.filter((r) => r.staffId)
    if (!filled.length) return toast.error('Selecciona al menos a una persona.')
    for (const r of filled) {
      const name = staff.find((s) => s.id === r.staffId)?.full_name ?? 'una persona'
      if (!r.role.trim()) return toast.error(`Escribe la función de ${name}.`)
      const v = Number(r.payment || 0)
      if (!Number.isFinite(v) || v < 0) return toast.error(`El pago de ${name} no es válido.`)
      const dupExisting = existing.some((a) => a.staff_id === r.staffId && a.role.trim().toLowerCase() === r.role.trim().toLowerCase())
      const dupHere = filled.filter((x) => x.staffId === r.staffId && x.role.trim().toLowerCase() === r.role.trim().toLowerCase()).length > 1
      if (dupExisting || dupHere) return toast.error(`${name} ya está asignado(a) como ${r.role} en este evento.`)
    }
    setSaving(true)
    try {
      await must(
        supabase
          .from('assignments')
          .insert(filled.map((r) => ({ event_id: eventId, staff_id: r.staffId, role: r.role.trim(), payment: Number(r.payment || 0) })))
          .select('id'),
      )
      toast.success(filled.length === 1 ? 'Persona asignada al evento' : `${filled.length} personas asignadas al evento`)
      onSaved()
      onClose()
    } catch (err) {
      toast.error(err)
    } finally {
      setSaving(false)
    }
  }

  const count = rows.filter((r) => r.staffId).length

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Asignar equipo al evento"
      size="lg"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn-primary" type="submit" form="multi-assign-form" disabled={saving || count === 0}>
            {saving ? 'Guardando…' : count > 1 ? `Asignar ${count} personas` : 'Asignar'}
          </button>
        </>
      }
    >
      <form id="multi-assign-form" onSubmit={submit} className="space-y-3">
        <p className="text-sm text-slate-500">Agrega a todas las personas que van a cubrir el evento. Las filas vacías no se guardan.</p>
        <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1fr)_auto] gap-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400 md:grid">
          <span>Persona</span>
          <span>Función</span>
          <span>{isAdmin ? 'Pago' : ''}</span>
          <span className="w-8" />
        </div>
        {rows.map((r) => {
          const sel = staff.find((s) => s.id === r.staffId)
          const roleOptions = Array.from(new Set([...(sel?.roles ?? []), ...STAFF_ROLES]))
          const busy = r.staffId ? busyMap.get(r.staffId) : undefined
          return (
            <div key={r.key} className="rounded-lg border border-slate-200 p-2 md:border-0 md:p-0">
              <div className="grid grid-cols-1 gap-2 md:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1fr)_auto]">
                <Combobox items={items} value={r.staffId} onChange={(id) => update(r.key, { staffId: id })} placeholder="Busca a la persona…" emptyText="No hay personas. Regístralas en Equipo humano." />
                <div>
                  <input className="input" list={`roles-${r.key}`} placeholder="Función" value={r.role} onChange={(e) => update(r.key, { role: e.target.value })} />
                  <datalist id={`roles-${r.key}`}>
                    {roleOptions.map((o) => (
                      <option key={o} value={o} />
                    ))}
                  </datalist>
                </div>
                {isAdmin ? (
                  <input className="input" type="number" min="0" step="0.01" placeholder="Pago $" value={r.payment} onChange={(e) => update(r.key, { payment: e.target.value })} />
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  className="btn-icon justify-self-end hover:text-red-600"
                  onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [newRow()]))}
                  title="Quitar fila"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              {busy && (
                <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> Ya está asignado(a) ese día en: {busy.join(', ')}
                </p>
              )}
            </div>
          )
        })}
        <button type="button" className="btn-ghost btn-sm" onClick={() => setRows((rs) => [...rs, newRow()])}>
          <Plus className="h-4 w-4" /> Agregar otra persona
        </button>
      </form>
    </Modal>
  )
}
