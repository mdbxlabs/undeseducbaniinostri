import type { ReactNode } from 'react'

/**
 * Markdown minim și sigur pentru răspunsurile lui Ban: paragrafe, liste, **îngroșat** și
 * linkuri către paginile site-ului (doar căi care încep cu „/”). Nu produce HTML brut.
 */
const INLINE = /(\*\*[^*]+\*\*|\[[^\]]+\]\(\/[^)\s]*\))/g

function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    const key = `${i}-${part.slice(0, 12)}`
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4)
      return <strong key={key}>{part.slice(2, -2)}</strong>
    const link = /^\[([^\]]+)\]\((\/[^)\s]*)\)$/.exec(part)
    if (link) {
      return (
        // Căile din text sunt libere; folosim un <a> simplu, ca să nu depindă de tipurile rutelor.
        <a key={key} href={link[2]}>
          {link[1]}
        </a>
      )
    }
    return part
  })
}

export function Markdown({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/)
  return (
    <div className="grid gap-3">
      {blocks.map((b, i) => {
        const lines = b.split('\n')
        const key = `${i}-${b.slice(0, 16)}`
        if (lines.every((l) => /^\s*([-*]|\d+\.)\s+/.test(l))) {
          const ordered = /^\s*\d+\./.test(lines[0] ?? '')
          const items = lines.map((l) => l.replace(/^\s*([-*]|\d+\.)\s+/, ''))
          const Tag = ordered ? 'ol' : 'ul'
          return (
            <Tag key={key} className={`${ordered ? 'list-decimal' : 'list-disc'} grid gap-1 pl-6`}>
              {items.map((it) => (
                <li key={it}>{inline(it)}</li>
              ))}
            </Tag>
          )
        }
        return (
          <p key={key} className="whitespace-pre-wrap">
            {inline(b)}
          </p>
        )
      })}
    </div>
  )
}
