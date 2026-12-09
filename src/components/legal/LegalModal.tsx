import { Modal } from '../ui'
import LegalDoc, { LEGAL_TITLES, type LegalKind } from './LegalDoc'

export default function LegalModal({ kind, onClose }: { kind: LegalKind | null; onClose: () => void }) {
  return (
    <Modal
      open={!!kind}
      onClose={onClose}
      title={kind ? LEGAL_TITLES[kind] : ''}
      size="lg"
      footer={
        <button className="btn-primary" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      {kind && <LegalDoc kind={kind} />}
    </Modal>
  )
}
