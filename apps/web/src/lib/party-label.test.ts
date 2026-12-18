import { describe, expect, it } from 'vitest'
import { partiesOf } from './party-label'

describe('partiesOf', () => {
  it('ia partidul fiecărui inițiator, fără dubluri, păstrând etichetele distincte', () => {
    expect(
      partiesOf(
        'Pop Ion - senator PNL; Ionescu Ana - deputat PNL; Petrov Ivan - deputat USR (minoritãti); Vasile Dan - senator USR',
      ),
    ).toEqual(['PNL', 'USR (minoritãti)', 'USR'])
  })
  it('Guvernul nu are partid', () => {
    expect(partiesOf('Guvernul României')).toEqual([])
  })
})
