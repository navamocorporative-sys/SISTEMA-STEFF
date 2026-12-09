import { useState } from 'react'
import { BarChart3, FileCheck2, Layers, Map, MessageSquareHeart, Users } from 'lucide-react'
import { ErrorBlock, LoadingBlock, PageHeader, Tabs } from '../../components/ui'
import { useQuery } from '../../hooks/useQuery'
import { supabase, must } from '../../lib/supabase'
import type { Plan } from '../../lib/types'
import type { AccountRow } from './types'
import OverviewTab from './OverviewTab'
import AccountsTab from './AccountsTab'
import MapTab from './MapTab'
import PlansTab from './PlansTab'
import { AcceptancesTab, FeedbackTab } from './ListsTabs'

type TabKey = 'resumen' | 'suscriptores' | 'mapa' | 'planes' | 'opiniones' | 'terminos'

export default function PlatformPage() {
  const [tab, setTab] = useState<TabKey>('resumen')
  const q = useQuery(async () => {
    const [ov, plans] = await Promise.all([
      supabase.rpc('platform_overview'),
      must<Plan[]>(supabase.from('plans').select('*').order('sort').order('name')),
    ])
    if (ov.error) throw ov.error
    return { accounts: (ov.data ?? []) as AccountRow[], plans }
  }, [])

  return (
    <div>
      <PageHeader title="Suscriptores" subtitle="Administra las cuentas de tus suscriptores, sus planes y cómo usan el sistema." />
      <Tabs<TabKey>
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'resumen', label: 'Resumen y gráficas', icon: <BarChart3 className="h-4 w-4" /> },
          { value: 'suscriptores', label: 'Suscriptores', icon: <Users className="h-4 w-4" /> },
          { value: 'mapa', label: 'Mapa de eventos', icon: <Map className="h-4 w-4" /> },
          { value: 'planes', label: 'Planes', icon: <Layers className="h-4 w-4" /> },
          { value: 'opiniones', label: 'Opiniones', icon: <MessageSquareHeart className="h-4 w-4" /> },
          { value: 'terminos', label: 'Términos aceptados', icon: <FileCheck2 className="h-4 w-4" /> },
        ]}
      />
      {q.loading && !q.data ? (
        <LoadingBlock />
      ) : q.error || !q.data ? (
        <ErrorBlock message={q.error ?? 'No se pudo cargar la información.'} onRetry={q.reload} />
      ) : (
        <>
          {tab === 'resumen' && <OverviewTab accounts={q.data.accounts} />}
          {tab === 'suscriptores' && <AccountsTab accounts={q.data.accounts} plans={q.data.plans} onChanged={() => void q.reload()} />}
          {tab === 'mapa' && <MapTab />}
          {tab === 'planes' && <PlansTab plans={q.data.plans} accounts={q.data.accounts} onChanged={() => void q.reload()} />}
          {tab === 'opiniones' && <FeedbackTab />}
          {tab === 'terminos' && <AcceptancesTab />}
        </>
      )}
    </div>
  )
}
