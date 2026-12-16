import { describe, expect, it } from 'vitest'
import { fold } from './text'

describe('fold', () => {
  it('tratează la fel ș cu virgulă și ş cu sedilă', () => {
    expect(fold('Școala Ştefan cel Mare')).toBe(fold('scoala stefan cel mare'))
    expect(fold('Târgu Mureș')).toBe('targu mures')
    expect(fold('ŢĂNDĂREI')).toBe('tandarei')
  })
})
