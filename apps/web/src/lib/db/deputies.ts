import { createCollection, localOnlyCollectionOptions } from '@tanstack/react-db'

/**
 * Colecție locală, doar în browser, pentru căutarea live în lista deputaților.
 * TanStack DB nu are SSR: de aceea e folosită doar într-o insulă client (`ClientOnly`), iar lista
 * redată pe server rămâne baza paginii. Versiunea e fixată exact (release candidate).
 */
export type DeputyRow = {
  id: string
  name: string
  groupId: string
  circumscription: string | null
  /** Numele fără diacritice și cu litere mici, pentru căutarea fără diacritice. */
  search: string
}

/** „Şoşoacă Ţepeş” și „Sosoaca Tepes” dau aceeași cheie; ș/ş și ț/ţ sunt litere diferite în Unicode. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('ro')
    .replace(/\s+/g, ' ')
    .trim()
}

export function toRows(
  deputies: {
    id: string
    name: string
    groupId: string
    circumscription: { number: number; name: string } | null
  }[],
): DeputyRow[] {
  return deputies.map((d) => ({
    id: d.id,
    name: d.name,
    groupId: d.groupId,
    circumscription: d.circumscription
      ? `${d.circumscription.number} / ${d.circumscription.name}`
      : null,
    search: normalize(`${d.name} ${d.circumscription?.name ?? ''}`),
  }))
}

export function createDeputiesCollection(rows: DeputyRow[]) {
  return createCollection(
    localOnlyCollectionOptions<DeputyRow, string>({
      id: 'deputati',
      getKey: (r) => r.id,
      initialData: rows,
    }),
  )
}
