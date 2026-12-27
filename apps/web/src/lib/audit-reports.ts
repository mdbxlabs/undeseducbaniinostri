/**
 * Rapoartele Curții de Conturi privind finanțele publice locale pe anul 2024, câte unul pe județ,
 * publicate în 2026. Sunt doar trimiteri către documentele oficiale; adresele au fost luate din
 * pagina Curții la 27.12.2026.
 */
export const AUDIT_REPORTS_PAGE =
  'https://www.curteadeconturi.ro/ce-facem/rapoarte-privind-finantele-publice-locale/'
export const AUDIT_REPORTS_YEAR = 2024

// Numele fișierelor nu sunt uniforme: unele au „-1”, unul e încărcat în altă lună.
const SUFFIXED = new Set(['Alba', 'Arad', 'Arges', 'Bacau', 'Bihor'])

export function auditReportUrl(county: string): string {
  const month = county === 'Ialomita' ? '11' : '10'
  const file = `RFPL-${AUDIT_REPORTS_YEAR}-${county.replaceAll(' ', '-')}${SUFFIXED.has(county) ? '-1' : ''}`
  return `https://www.curteadeconturi.ro/wp-content/uploads/2026/${month}/${file}.pdf`
}
