import { Link } from '@tanstack/react-router'
import { type GlossaryId, glossaryEntry } from '../lib/glossary'
import { Tip } from './ui/tooltip'

/** Termen tehnic cu explicație la hover/focus; linkul duce la glosar (funcționează și pe telefon). */
export function Term({ id, children }: { id: GlossaryId; children?: string }) {
  const g = glossaryEntry(id)
  if (!g) return <>{children}</>
  return (
    <Tip label={g.def()}>
      <Link to="/glosar" hash={id} className="underline decoration-dotted underline-offset-4">
        {children ?? g.term()}
      </Link>
    </Tip>
  )
}
