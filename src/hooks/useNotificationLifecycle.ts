import { router, usePathname, useRootNavigationState } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import {
  consumeInitialNotificationEventId,
  setupNotificationChannel,
  subscribeNotificationTaps,
  syncEventReminders,
} from '@/utils/notifications';

const isWeb = Platform.OS === 'web';

/**
 * Conecta las notificaciones locales con el arranque y navegación raíz:
 * - Crea el canal Android al iniciar (cuando el módulo nativo existe).
 * - Captura toques en primer plano, segundo plano y arranque en frío para
 *   navegar a `/events/[id]`.
 * - Reconcilia recordatorios al iniciar sesión y al volver a primer plano.
 */
export function useNotificationLifecycle(hasSession: boolean, isSessionLoading: boolean) {
  const [pendingEventId, setPendingEventId] = useState<string | null>(null);
  const rootNavState = useRootNavigationState();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  useEffect(() => {
    if (isWeb) return;
    void setupNotificationChannel();

    const initialEventId = consumeInitialNotificationEventId();
    if (initialEventId) setPendingEventId(initialEventId);

    return subscribeNotificationTaps((eventId) => setPendingEventId(eventId));
  }, []);

  const navReady = Boolean(rootNavState?.key);

  useEffect(() => {
    if (!pendingEventId || isSessionLoading || !hasSession || !navReady) return;
    const targetId = pendingEventId;

    const frame = requestAnimationFrame(() => {
      setPendingEventId((current) => (current === targetId ? null : current));
      if (pathnameRef.current === `/events/${targetId}`) return;
      router.push({ pathname: '/events/[id]', params: { id: targetId } });
    });
    return () => cancelAnimationFrame(frame);
  }, [pendingEventId, hasSession, isSessionLoading, navReady]);

  useEffect(() => {
    if (isWeb || isSessionLoading || !hasSession) return;
    void syncEventReminders();

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncEventReminders();
    });
    return () => subscription.remove();
  }, [hasSession, isSessionLoading]);
}
