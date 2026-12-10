export interface AccountRow {
  id: string
  name: string
  status: 'activa' | 'suspendida'
  starts_on: string
  expires_on: string | null
  is_trial: boolean
  phone: string
  email: string
  city: string
  notes: string
  created_at: string
  plan_id: string | null
  plan_name: string | null
  is_mine: boolean
  owner_username: string | null
  owner_name?: string | null
  owner_email?: string | null
  signup_source?: 'admin' | 'registro' | 'google'
  needs_setup?: boolean
  users_count: number
  staff_count: number
  events_count: number
  clients_count: number
  contracts_count: number
  usage_30d: number
  last_activity: string | null
}

export interface NameCount {
  name: string
  count: number
}

export interface UsageData {
  by_module: NameCount[]
  by_action: NameCount[]
  by_day: { day: string; count: number }[]
  by_account: NameCount[]
  events_by_account: NameCount[]
}

export type AccountState = 'activa' | 'prueba' | 'por_vencer' | 'vencida' | 'suspendida' | 'propia'
