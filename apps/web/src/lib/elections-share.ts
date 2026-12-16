/** Procent cu o zecimală, din numere întregi (rezultatul e text, fără float). */
export function share(part: number, whole: number): string | null {
  if (whole <= 0) return null
  const tenths = Math.round((part * 1000) / whole)
  return `${Math.floor(tenths / 10)}.${tenths % 10}`
}
