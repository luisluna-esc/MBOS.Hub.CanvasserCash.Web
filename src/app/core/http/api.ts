import { ApiMessage } from '../auth/auth.models';

/** Respuesta de POST/PUT/DELETE del backend (ResponsePost). */
export interface WriteResponse {
  id: number;
  messages: ApiMessage[];
}

/** Primer mensaje que mandó el backend en un error HTTP (ej. "Saldo insuficiente..."). */
export function apiErrorMessage(error: unknown): string | undefined {
  return (error as { error?: { messages?: { description: string }[] } })?.error?.messages?.[0]?.description;
}

/** Primer mensaje de una respuesta correcta (ej. "Reporte guardado: 215 ColporCash."). */
export function apiMessage(response: WriteResponse | null | undefined): string | undefined {
  return response?.messages?.[0]?.description;
}

/** Quita los filtros vacíos para no mandarlos como query params. */
export function cleanParams(filters: object): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(filters)) {
    if (value !== null && value !== undefined && value !== '') {
      clean[key] = value as string | number | boolean;
    }
  }
  return clean;
}

/** Descarga un archivo (Excel, PDF) que llegó como Blob. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
