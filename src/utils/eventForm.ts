/**
 * Lógica compartida del formulario de eventos (mismo papel que `tagForm.ts`):
 * valores iniciales y conversión formulario <-> DTO. Son funciones puras: no
 * tienen estado ni tocan la red, por eso viven aquí y no en un hook.
 */

import type { AdminEvent, CreateEventDto, UpdateEventDto } from '@/types';
import { toApiDate, toDateInputValue, toTimeInputValue } from '@/utils/format';

/** Valores del formulario de eventos: fechas como AAAA-MM-DD y horas como HH:MM (24 h). */
export interface EventFormValues {
  name: string;
  description: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  isActive: boolean;
}

export const EVENT_DEFAULTS: EventFormValues = {
  name: '',
  description: '',
  startDate: '',
  startTime: '09:00',
  endDate: '',
  endTime: '18:00',
  isActive: true,
};

/** Un evento del backend al formulario. */
export function eventToForm(event: AdminEvent): EventFormValues {
  return {
    name: event.name,
    description: event.description ?? '',
    startDate: toDateInputValue(event.startDate),
    startTime: toTimeInputValue(event.startDate),
    endDate: toDateInputValue(event.endDate),
    endTime: toTimeInputValue(event.endDate),
    isActive: event.isActive,
  };
}

/** Del formulario de crear al DTO: la descripción vacía se omite. */
export function formToCreateEvent(values: EventFormValues): CreateEventDto {
  return {
    name: values.name.trim(),
    description: values.description.trim() || undefined,
    startDate: toApiDate(values.startDate.trim(), values.startTime.trim()),
    endDate: toApiDate(values.endDate.trim(), values.endTime.trim()),
    isActive: values.isActive,
  };
}

type Dirty = Partial<Record<keyof EventFormValues, boolean>>;

/** Del formulario de editar al PATCH: solo viaja lo que cambió. */
export function formToUpdateEvent(values: EventFormValues, dirty: Dirty): UpdateEventDto {
  const patch: UpdateEventDto = {};
  if (dirty.name) patch.name = values.name.trim();
  if (dirty.description) patch.description = values.description.trim();
  if (dirty.startDate || dirty.startTime) {
    patch.startDate = toApiDate(values.startDate.trim(), values.startTime.trim());
  }
  if (dirty.endDate || dirty.endTime) {
    patch.endDate = toApiDate(values.endDate.trim(), values.endTime.trim());
  }
  if (dirty.isActive) patch.isActive = values.isActive;
  return patch;
}
