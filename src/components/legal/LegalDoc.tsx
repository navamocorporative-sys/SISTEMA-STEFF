import { LEGAL_UPDATED, PRIVACY, TERMS, type LegalSection } from '../../lib/legal'

export type LegalKind = 'terminos' | 'privacidad'

export const LEGAL_TITLES: Record<LegalKind, string> = {
  terminos: 'Términos y condiciones de uso',
  privacidad: 'Aviso de privacidad integral',
}

export default function LegalDoc({ kind }: { kind: LegalKind }) {
  const sections: LegalSection[] = kind === 'terminos' ? TERMS : PRIVACY
  return (
    <article className="text-[13.5px] leading-relaxed text-slate-700">
      <p className="mb-5 text-xs font-semibold uppercase tracking-wide text-slate-400">Última actualización: {LEGAL_UPDATED}</p>
      {sections.map((s) => (
        <section key={s.title} className="mb-5">
          <h3 className="mb-2 font-display text-sm font-bold text-navy-900">{s.title}</h3>
          {s.paragraphs.map((p, i) => (
            <p key={i} className="mb-2 text-justify">
              {p}
            </p>
          ))}
        </section>
      ))}
    </article>
  )
}
