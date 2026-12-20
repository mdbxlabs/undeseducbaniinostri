import { describe, expect, it } from 'vitest'
import { canExport } from './datasets'
import { exportManifest } from './manifest'

describe('exportul datelor', () => {
  it('nu exportă un set a cărui sursă nu permite redistribuirea', () => {
    expect(canExport('sicap-portal')).toBe(false)
    expect(canExport('ani-declaratii')).toBe(false)
  })
  it('registrul propriu se exportă mereu', () => {
    expect(canExport('registru')).toBe(true)
  })
})

describe('manifest', () => {
  it('este exportat ca funcție', () => {
    expect(typeof exportManifest).toBe('function')
  })
})
