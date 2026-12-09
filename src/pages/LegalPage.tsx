import { PageHeader } from '../components/ui'
import LegalDoc, { LEGAL_TITLES, type LegalKind } from '../components/legal/LegalDoc'

export default function LegalPage({ kind }: { kind: LegalKind }) {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={LEGAL_TITLES[kind]} />
      <div className="card p-6 sm:p-8">
        <LegalDoc kind={kind} />
      </div>
    </div>
  )
}
