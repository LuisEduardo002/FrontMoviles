/**
 * Campo de texto conectado a react-hook-form.
 *
 * `Controller` es el puente entre el formulario y un input de React Native:
 * le entrega el valor actual y recibe los cambios. Gracias a eso la pantalla
 * no necesita un `useState` por cada campo.
 */

import type { ReactNode } from 'react';
import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
  type RegisterOptions,
} from 'react-hook-form';
import { Animated, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useInputFocus } from '@/hooks/useInputFocus';
import { useShake } from '@/hooks/useShake';
import { FieldToken } from '@/theme/Token';
import { colors } from '@/theme/tokens';
import { inputClassName, inputStyle, type InputState } from '@/components/ui/inputStyle';

// Hereda todas las props de TextInput (keyboardType, secureTextEntry...) y
// añade las del formulario.
type Props<T extends FieldValues, N extends Path<T> = Path<T>> = TextInputProps & {
  control: Control<T>;
  /** Nombre del campo dentro del formulario. TypeScript solo acepta los que existen. */
  name: N;
  label: string;
  /** Texto de ayuda bajo el campo, cuando no hay error. */
  hint?: string;
  /** Reglas de validación: required, minLength, pattern, validate... */
  rules?: RegisterOptions<T, N>;
  format?: 'date' | 'time';
};

export default function Field<T extends FieldValues, N extends Path<T> = Path<T>>({
  control,
  name,
  label,
  hint,
  rules,
  format,
  multiline,
  ...input
}: Props<T, N>) {
  const focus = useInputFocus();

  return (
    <Controller
      control={control}
      name={name}
      rules={rules}
      render={({ field: { onChange, onBlur, value, ref }, fieldState: { error, isDirty } }) => {
        const state: InputState = error
          ? 'error'
          : focus.isFocused
            ? 'focused'
            : isDirty && value
              ? 'valid'
              : 'default';

        return (
          <View className={FieldToken.container}>
            <Text className={FieldToken.label}>{label}</Text>
            <Shake trigger={error?.message}>
              <TextInput
                // Con la ref, react-hook-form enfoca el primer campo con error al
                // enviar: en formularios largos el usuario ve qué falló.
                ref={ref}
                className={`${inputClassName(state)} ${multiline ? FieldToken.multiline : ''}`}
                style={inputStyle(state)}
                value={value as string | undefined}
                onChangeText={(text) => onChange(formatInput(text, format))}
                onFocus={focus.onFocus}
                onBlur={() => {
                  focus.onBlur();
                  onBlur();
                }}
                autoCapitalize="none"
                placeholderTextColor={colors.disabledText}
                multiline={multiline}
                textAlignVertical={multiline ? 'top' : 'center'}
                {...input}
              />
            </Shake>
            {/* El mensaje sale de las `rules`: quien define la regla define el texto. */}
            {error ? (
              <Text className={FieldToken.error}>{error.message}</Text>
            ) : (
              !!hint && <Text className={FieldToken.hint}>{hint}</Text>
            )}
          </View>
        );
      }}
    />
  );
}

/** Sacude a su hijo cuando `trigger` pasa a tener un valor (aparece un error). */
function Shake({ trigger, children }: { trigger?: string; children: ReactNode }) {
  const offset = useShake(trigger);
  return <Animated.View style={{ transform: [{ translateX: offset }] }}>{children}</Animated.View>;
}

function formatInput(value: string, format?: 'date' | 'time'): string {
  if (format === 'date') return formatDateInput(value);
  if (format === 'time') return formatTimeInput(value);
  return value;
}

function formatDateInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

function formatTimeInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}
