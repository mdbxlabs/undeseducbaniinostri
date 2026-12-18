import { describe, expect, it } from 'vitest'
import { loadIndicators, loadThemeHeads, loadThemeIndicators, THEMES } from './indicators'

describe('loadThemeIndicators', () => {
  it('întoarce doar indicatorii temei cerute și păstrează verificarea', async () => {
    const all = await loadIndicators()
    for (const theme of THEMES) {
      const t = await loadThemeIndicators(theme)
      expect(t.verified).toBe(all.verified)
      expect(t.indicators).toEqual(all.indicators.filter((i) => i.theme === theme))
      expect(t.indicators.every((i) => i.theme === theme)).toBe(true)
    }
  })
})

describe('loadThemeHeads', () => {
  it('întoarce primul indicator al fiecărei teme, în ordinea temelor', async () => {
    const all = await loadIndicators()
    const heads = await loadThemeHeads()
    for (const t of THEMES) {
      expect(heads.indicators.find((i) => i.theme === t)).toEqual(
        all.indicators.find((i) => i.theme === t),
      )
    }
    expect(heads.indicators.length).toBeLessThanOrEqual(THEMES.length)
  })
})
