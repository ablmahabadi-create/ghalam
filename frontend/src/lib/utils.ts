import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** ادغام هوشمند کلاس‌های Tailwind. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
