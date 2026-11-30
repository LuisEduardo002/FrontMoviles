import { useForm } from 'react-hook-form';
import { solveTagRiddle } from '@/api/tags';
import type { SolveRiddleResult } from '@/types';
import { hapticError, hapticSuccess } from '@/utils/haptics';

/**
 * Formulario de un acertijo de tag oculto: valida que haya texto, consulta
 * al backend y, si acierta, entrega las coordenadas recién reveladas para
 * actualizar la tarjeta al instante.
 */
export function useRiddleSolver(
  tagId: string,
  onSolved?: (tagId: string, result: SolveRiddleResult) => void,
) {
  const { control, handleSubmit, setError, reset, formState } = useForm<{ answer: string }>({
    defaultValues: { answer: '' },
  });

  const submit = handleSubmit(async ({ answer }) => {
    const trimmed = answer.trim();
    if (!trimmed) {
      hapticError();
      setError('answer', { message: 'Escribe tu respuesta' });
      return;
    }

    try {
      const result = await solveTagRiddle(tagId, trimmed);
      hapticSuccess();
      reset();
      onSolved?.(tagId, result);
    } catch (failure) {
      hapticError();
      setError('root', { message: (failure as Error).message });
    }
  }, hapticError);

  return {
    control,
    submit,
    error: formState.errors.root?.message,
    isSubmitting: formState.isSubmitting,
  };
}
