import { formatNumber } from '@angular/common';
import { APP_LOCALE } from './money';

/** ColporCash (billetes virtuales): sin decimales si es entero, hasta dos si no. "1.250" / "12,5". */
export function formatCash(value: unknown): string {
  return formatNumber(Number(value) || 0, APP_LOCALE, '1.0-2');
}

/** Cantidades (horas, presentaciones, libros). */
export function formatQuantity(value: unknown): string {
  return formatNumber(Number(value) || 0, APP_LOCALE, '1.0-2');
}
