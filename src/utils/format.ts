/**
 * Formato de fechas centralizado: el backend habla ISO 8601 y las pantallas
 * muestran texto corto en español. Si cambia el formato, se cambia aquí.
 */

/** "2026-09-20" -> "20 sep 2026". Si no parsea, devuelve el texto original. */
export function formatDate(iso: string): string {
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "2026-09-10T18:32:00.000Z" -> "10 sep 2026, 6:32 p. m.". */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Valida los formatos que piden los formularios: YYYY-MM-DD y HH:MM (24 h). */
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Verifica formato AAAA-MM-DD y que el mes y día existan en el calendario. */
export function isValidDateInput(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
}

/** Convierte una fecha ISO del backend a la fecha local YYYY-MM-DD usada por los formularios. */
export function toDateInputValue(value: string): string {
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Extrae la hora local HH:MM (24 h) de una fecha ISO del backend. */
export function toTimeInputValue(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '12:00';
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/**
 * Convierte fecha local YYYY-MM-DD y hora HH:MM al ISO que esperan los DTOs de eventos.
 * Construye el Date en hora local para coincidir con `formatDateTime` y los avisos 1 h antes.
 */
export function toApiDate(value: string, time = '12:00'): string {
  const [year, month, day] = value.split('-').map(Number);
  const [hour = 12, minute = 0] = time.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute, 0, 0).toISOString();
}

/** Hoy en YYYY-MM-DD, para precargar `scannedAt` en el formulario de escaneos. */
export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/** "1 tag", "3 tags": el número con la palabra en singular o plural. */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
