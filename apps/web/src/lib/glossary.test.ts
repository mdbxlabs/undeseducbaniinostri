import { describe, expect, it } from 'vitest'
import { GLOSSARY } from './glossary'

describe('glosar', () => {
  it('fiecare termen are id unic, termen și definiție nevide', () => {
    expect(new Set(GLOSSARY.map((g) => g.id)).size).toBe(GLOSSARY.length)
    for (const g of GLOSSARY) {
      expect(g.term().length).toBeGreaterThan(1)
      expect(g.def().length).toBeGreaterThan(20)
    }
  })
})
