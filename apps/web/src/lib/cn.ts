import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Îmbină clase Tailwind fără conflicte (convenția shadcn). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
