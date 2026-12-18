import { createLiveQueryCollection, like } from '@tanstack/db'
import { describe, expect, it } from 'vitest'
import { createDeputiesCollection, normalize, toRows } from './deputies'

const sample = toRows([
  {
    id: '1',
    name: 'Şoşoacă Ţepeş Test',
    groupId: '2',
    circumscription: { number: 4, name: 'BRAŞOV' },
  },
  { id: '2', name: 'Alt Nume', groupId: '1', circumscription: null },
])

describe('căutare în lista deputaților', () => {
  it('normalizează diacriticele vechi și noi și majusculele', () => {
    expect(normalize('Şoşoacă Ţepeş')).toBe('sosoaca tepes')
    expect(normalize('Șoșoacă Țepeș')).toBe('sosoaca tepes')
  })

  it('interogarea live găsește după nume sau județ, fără diacritice', async () => {
    const collection = createDeputiesCollection(sample)
    const live = createLiveQueryCollection((q) =>
      q.from({ d: collection }).where(({ d }) => like(d.search, '%brasov%')),
    )
    await live.preload()
    expect(live.toArray.map((r) => r.id)).toEqual(['1'])
  })

  it('minoritățile nu au circumscripție: câmpul rămâne null, nu 0', () => {
    expect(sample[1]?.circumscription).toBeNull()
  })
})
