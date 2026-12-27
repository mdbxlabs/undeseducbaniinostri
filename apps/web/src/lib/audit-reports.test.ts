import { describe, expect, it } from 'vitest'
import { auditReportUrl } from './audit-reports'

describe('rapoartele Curții de Conturi', () => {
  it('compune adresa după numele județului', () => {
    expect(auditReportUrl('Satu Mare')).toMatch(/2026\/10\/RFPL-2024-Satu-Mare\.pdf$/)
    expect(auditReportUrl('Alba')).toMatch(/RFPL-2024-Alba-1\.pdf$/)
    expect(auditReportUrl('Ialomita')).toMatch(/2026\/11\/RFPL-2024-Ialomita\.pdf$/)
  })
})
