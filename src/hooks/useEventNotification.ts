import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { AdminEvent } from '@/types';
import { showAlert } from '@/utils/dialog';
import { formatDateTime } from '@/utils/format';
import { hapticError, hapticSuccess, hapticTap } from '@/utils/haptics';
import {
  cancelEventReminder,
  reconcileSingleEventReminder,
  scheduleEventReminder,
} from '@/utils/notifications';

/**
 * Estado del recordatorio "1 hora antes" para un evento próximo. Se reconcilia
 * al entrar a la pantalla y al volver de segundo plano/Ajustes.
 */
export function useEventNotification(event: AdminEvent | null) {
  const [scheduledAt, setScheduledAt] = useState<Date | null>(null);
  const [isBusy, setBusy] = useState(false);
  const mounted = useRef(true);
  const busyRef = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const sync = useCallback(async () => {
    if (!event) {
      if (mounted.current) setScheduledAt(null);
      return;
    }
    const activeAt = await reconcileSingleEventReminder(event);
    if (mounted.current) setScheduledAt(activeAt);
  }, [event]);

  useFocusEffect(
    useCallback(() => {
      void sync();
    }, [sync]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    return () => subscription.remove();
  }, [sync]);

  const toggle = useCallback(async () => {
    if (!event || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      if (scheduledAt) {
        await cancelEventReminder(event.id);
        hapticTap();
        if (mounted.current) setScheduledAt(null);
        return;
      }

      const result = await scheduleEventReminder(event);
      if (result.status === 'scheduled') {
        hapticSuccess();
        if (mounted.current) setScheduledAt(result.triggerAt);
        void showAlert({
          title: 'Recordatorio programado',
          message: `Te avisaremos 1 hora antes: ${formatDateTime(result.triggerAt.toISOString())}.`,
          tone: 'success',
          confirmText: 'Listo',
        });
        return;
      }

      if (result.status === 'too-soon') {
        hapticError();
        void showAlert({
          title: 'Falta menos de 1 hora',
          message: `«${event.name}» empieza el ${formatDateTime(event.startDate)}, así que la hora del aviso (1 hora antes) ya pasó.`,
          tone: 'info',
          confirmText: 'Entendido',
        });
        return;
      }

      if (result.status === 'native-unavailable') {
        hapticError();
        void showAlert({
          title: 'Requiere nueva compilación',
          message:
            'Esta versión instalada no incluye el módulo nativo de notificaciones. Compila el dev build o el APK nuevo para programar recordatorios.',
          tone: 'info',
          confirmText: 'Entendido',
        });
        return;
      }

      if (result.status === 'unavailable') {
        hapticError();
        void showAlert({
          title: 'No se pudo programar',
          message: 'Ocurrió un error al programar el recordatorio local en este dispositivo.',
          tone: 'info',
          confirmText: 'Entendido',
        });
      }
    } finally {
      busyRef.current = false;
      if (mounted.current) setBusy(false);
    }
  }, [event, scheduledAt]);

  return { scheduledAt, isBusy, toggle };
}
