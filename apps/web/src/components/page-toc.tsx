import { useLocation } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { m } from '../paraglide/messages.js'

/**
 * „Pe această pagină”: legături spre secțiunile paginii (titlurile h2 cu id), ca filele unei
 * fișe. Se construiește după încărcare, din titlurile deja afișate; dacă sunt mai puțin de
 * trei secțiuni, nu apare.
 */
export function PageToc() {
  const ref = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const [items, setItems] = useState<{ id: string; text: string }[]>([])
  // biome-ignore lint/correctness/useExhaustiveDependencies: se refac legăturile la fiecare pagină
  useEffect(() => {
    const root = ref.current?.closest('main') ?? document
    const found = [...root.querySelectorAll<HTMLHeadingElement>('h2[id]')]
      .filter((h) => !h.classList.contains('sr-only') && h.offsetParent !== null)
      .map((h) => ({ id: h.id, text: h.textContent?.trim() ?? '' }))
      .filter((x) => x.text)
    setItems(found)
  }, [pathname])
  return (
    <nav ref={ref} aria-label={m.toc_label()} className={items.length < 3 ? 'hidden' : 'mt-6'}>
      <p className="text-sm font-bold text-ink-soft">{m.toc_label()}</p>
      <ul className="mt-2 flex list-none flex-wrap gap-x-5 gap-y-2 border-b border-rule p-0 pb-3 text-sm">
        {items.map((i) => (
          <li key={i.id}>
            <a href={`#${i.id}`}>{i.text}</a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
