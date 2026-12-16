import { describe, expect, it } from 'vitest'
import { band, indexToMedian, nearestByPopulation, summarize } from './peers'

const c = (id: string, population: number) => ({ id, population })

describe('localități similare (date sintetice)', () => {
  it('nu include localitatea aleasă și alege după raportul populațiilor', () => {
    const target = c('t', 10000)
    const r = nearestByPopulation(
      target,
      [c('t', 10000), c('a', 9000), c('b', 12000), c('c', 5000), c('d', 20000), c('e', 100)],
      3,
    )
    expect(r.map((x) => x.id)).toEqual(['a', 'b', 'c']) // 0.105, 0.182, 0.693 față de 0.693 la d: egal, id c < d
  })
  it('la egalitate de distanță decide id-ul, deci rezultatul e stabil', () => {
    const r = nearestByPopulation(c('t', 100), [c('z', 200), c('y', 50)], 1)
    expect(r[0]?.id).toBe('y')
  })
  it('mediană exactă pe întregi, număr impar și par', () => {
    expect(summarize('5', ['1', '3', '9'], 0).median).toBe('3')
    expect(summarize('5', ['1', '3', '9', '10'], 0).median).toBe('6')
  })
  it('mediană pe procente cu o zecimală', () => {
    expect(summarize('5', ['10.1', '10.2'], 1).median).toBe('10.2') // (10.1+10.2)/2 = 10.15 → 10.2
  })
  it('lipsa nu e zero: se numără separat și nu intră în mediană', () => {
    const s = summarize('5', ['2', null, '4', null], 0)
    expect(s.n).toBe(2)
    expect(s.missing).toBe(2)
    expect(s.median).toBe('3')
  })
  it('poziția față de grup: sub, egal, peste', () => {
    const s = summarize('4', ['1', '4', '4', '9', '12'], 0)
    expect([s.below, s.equal, s.above]).toEqual([1, 2, 2])
  })
  it('dacă localitatea nu are valoare, nu are poziție', () => {
    const s = summarize(null, ['1', '2'], 0)
    expect([s.below, s.equal, s.above]).toEqual([0, 0, 0])
  })
  it('cuartilele sunt valori reale din grup (nearest-rank)', () => {
    const s = summarize('0', ['10', '20', '30', '40'], 0)
    expect(s.p25).toBe('10')
    expect(s.p75).toBe('30')
  })
  it('valori negative', () => {
    expect(summarize('0', ['-3', '-1'], 0).median).toBe('-2')
  })
})

describe('exactitate și cazuri limită (sintetic)', () => {
  it('rapoarte egale decid după id, nu după zgomot de virgulă mobilă', () => {
    // 125 și 80 sunt la același raport (1,25) față de 100
    const r = nearestByPopulation(
      { id: 't', population: 100 },
      [
        { id: 'b', population: 125 },
        { id: 'a', population: 80 },
      ],
      1,
    )
    expect(r[0]?.id).toBe('a')
    const r2 = nearestByPopulation(
      { id: 't', population: 3 },
      [
        { id: 'y', population: 9 },
        { id: 'x', population: 1 },
      ],
      1,
    )
    expect(r2[0]?.id).toBe('x')
  })
  it('sub minN nu afișează mediană și sferturi, dar numără poziția', () => {
    const s = summarize('5', ['1', '9'], 0, 8)
    expect(s.median).toBeNull()
    expect(s.p25).toBeNull()
    expect(s.p75).toBeNull()
    expect([s.below, s.equal, s.above]).toEqual([1, 0, 1])
  })
  it('valori negative: jumătățile se rotunjesc în afara lui zero', () => {
    expect(summarize('0', ['-3', '-2'], 0).median).toBe('-3')
    expect(summarize('0', ['-0.3', '-0.2'], 1).median).toBe('-0.3')
  })
  it('toate valorile egale: egal la toți, nimeni sub sau peste', () => {
    const s = summarize('7', ['7', '7', '7'], 0)
    expect([s.below, s.equal, s.above]).toEqual([0, 3, 0])
  })
})

describe('indexToMedian', () => {
  it('mediana = 100, rotunjit la o zecimală', () => {
    expect(indexToMedian('1856', '890')).toBe('208.5')
    expect(indexToMedian('445', '890')).toBe('50.0')
    expect(indexToMedian('62.1', '62.1')).toBe('100.0')
  })
  it('null când lipsește ceva sau mediana nu e pozitivă', () => {
    expect(indexToMedian(null, '1')).toBeNull()
    expect(indexToMedian('1', '0')).toBeNull()
    expect(indexToMedian('1', '-5')).toBeNull()
  })
  it('încadrarea', () => {
    expect(band('49.9')).toBe('mult-mai-mic')
    expect(band('100.0')).toBe('in-linie')
    expect(band('110.0')).toBe('in-linie')
    expect(band('150.1')).toBe('mult-mai-mare')
  })
})
