import { Controller, type Control } from 'react-hook-form';
import { TIME_RE, isValidDateInput } from '@/utils/format';
import type { EventFormValues } from '@/utils/eventForm';
import Field from '@/components/ui/Field';
import { FormSection } from '@/components/ui/Screen';
import Segmented from '@/components/ui/Segmented';

const STATUS = [
  { label: 'Activo', value: true },
  { label: 'Inactivo', value: false },
] as const;

/** Campos del evento, compartidos por crear y editar. */
export default function EventForm({ control }: { control: Control<EventFormValues> }) {
  return (
    <>
      <FormSection title="Datos del evento">
        <Field
          control={control}
          name="name"
          label="Nombre"
          placeholder="Festival Centro 2026"
          rules={{
            required: 'El nombre es obligatorio',
            maxLength: { value: 80, message: 'Máximo 80 caracteres' },
          }}
        />
        <Field
          control={control}
          name="description"
          label="Descripción"
          placeholder="Rally de escaneos por el centro histórico"
          multiline
          numberOfLines={3}
          rules={{
            required: 'La descripción es obligatoria',
            maxLength: { value: 500, message: 'Máximo 500 caracteres' },
          }}
        />
      </FormSection>

      <FormSection
        title="Horario"
        description="Fecha AAAA-MM-DD y hora HH:MM (24 h). Los separadores se ponen solos.">
        <Field
          control={control}
          name="startDate"
          label="Fecha de inicio"
          placeholder="2026-09-20"
          keyboardType="number-pad"
          format="date"
          rules={{
            required: 'La fecha de inicio es obligatoria',
            validate: (value) => isValidDateInput(value) || 'Usa una fecha válida (AAAA-MM-DD)',
          }}
        />
        <Field
          control={control}
          name="startTime"
          label="Hora de inicio"
          placeholder="09:00"
          keyboardType="number-pad"
          format="time"
          rules={{
            required: 'La hora de inicio es obligatoria',
            pattern: { value: TIME_RE, message: 'Usa formato HH:MM (00:00 a 23:59)' },
          }}
        />
        <Field
          control={control}
          name="endDate"
          label="Fecha de fin"
          placeholder="2026-09-22"
          keyboardType="number-pad"
          format="date"
          rules={{
            required: 'La fecha de fin es obligatoria',
            deps: 'startDate',
            validate: {
              valid: (value) => isValidDateInput(value) || 'Usa una fecha válida (AAAA-MM-DD)',
              afterStart: (value, values) =>
                !isValidDateInput(values.startDate) ||
                value >= values.startDate ||
                'La fecha de fin no puede ser anterior al inicio',
            },
          }}
        />
        <Field
          control={control}
          name="endTime"
          label="Hora de fin"
          placeholder="18:00"
          keyboardType="number-pad"
          format="time"
          rules={{
            required: 'La hora de fin es obligatoria',
            deps: ['startDate', 'startTime', 'endDate'],
            pattern: { value: TIME_RE, message: 'Usa formato HH:MM (00:00 a 23:59)' },
            validate: (value, values) =>
              values.endDate !== values.startDate ||
              !TIME_RE.test(values.startTime) ||
              value > values.startTime ||
              'La hora de fin debe ser posterior a la de inicio',
          }}
        />
      </FormSection>

      <FormSection title="Estado" description="Un evento inactivo queda pausado para los jugadores.">
        <Controller
          control={control}
          name="isActive"
          render={({ field: { value, onChange } }) => (
            <Segmented options={STATUS} value={value} onChange={onChange} />
          )}
        />
      </FormSection>
    </>
  );
}
