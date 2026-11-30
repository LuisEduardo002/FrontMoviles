/**
 * Notificaciones locales de NFHunter (recordatorios 1 h antes de un evento).
 *
 * Igual que `utils/nfc.ts`, carga `expo-notifications` y `expo-device` con
 * protección bajo demanda:
 * - Pre-verifica cada módulo nativo con `requireOptionalNativeModule` antes de
 *   hacer `require(...)`, porque Metro (`guardedLoadModule`) reporta error
 *   fatal si un `require` lanza fuera de carga inicial, incluso dentro de `try`.
 * - Carga únicamente los submódulos locales (`ExpoNotificationScheduler`, etc.)
 *   sin importar `ExpoPushTokenManager`, evitando el crash en Expo Go Android.
 */

import { requireOptionalNativeModule } from 'expo';
import type * as DeviceTypes from 'expo-device';
import type * as NotificationsTypes from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import { listEvents } from '@/api/events';
import { colors } from '@/theme/tokens';
import type { AdminEvent } from '@/types';
import { showAlert } from '@/utils/dialog';
import { eventPhase } from '@/utils/events';

export const EVENT_REMINDER_CHANNEL_ID = 'event-reminders';
const REMINDER_PREFIX = 'event-reminder:';
const ONE_HOUR_MS = 60 * 60 * 1000;
const INEXACT_ALARM_GRACE_MS = 15 * 60 * 1000;

const isWeb = Platform.OS === 'web';

type NotificationsApi = Pick<
  typeof NotificationsTypes,
  | 'setNotificationHandler'
  | 'setNotificationChannelAsync'
  | 'getPermissionsAsync'
  | 'requestPermissionsAsync'
  | 'scheduleNotificationAsync'
  | 'cancelScheduledNotificationAsync'
  | 'getAllScheduledNotificationsAsync'
  | 'addNotificationResponseReceivedListener'
  | 'getLastNotificationResponse'
  | 'clearLastNotificationResponse'
  | 'SchedulableTriggerInputTypes'
  | 'AndroidImportance'
  | 'IosAuthorizationStatus'
>;

interface ReminderData {
  eventId?: string;
  eventName?: string;
  startDate?: string;
  endDate?: string;
  isActive?: boolean;
}

export type ScheduleReminderResult =
  | { status: 'scheduled'; triggerAt: Date }
  | { status: 'too-soon' | 'unavailable' | 'native-unavailable' | 'denied' };

let cachedNotifications: NotificationsApi | null | undefined;
let handlerRegistered = false;

function hasNativeModule(name: string): boolean {
  try {
    return requireOptionalNativeModule(name) !== null;
  } catch {
    return false;
  }
}

function canUseLocalNotifications(): boolean {
  const required = [
    'ExpoNotificationScheduler',
    'ExpoNotificationPermissionsModule',
    'ExpoNotificationsEmitter',
    'ExpoNotificationsHandlerModule',
  ];
  if (Platform.OS === 'android') {
    required.push('ExpoNotificationChannelManager');
  }
  return required.every(hasNativeModule);
}

function loadLocalSubmodules(): NotificationsApi | null {
  try {
    const handler = require('expo-notifications/build/NotificationsHandler') as typeof import('expo-notifications/build/NotificationsHandler');
    const channels = require('expo-notifications/build/setNotificationChannelAsync') as typeof import('expo-notifications/build/setNotificationChannelAsync');
    const channelTypes = require('expo-notifications/build/NotificationChannelManager.types') as typeof import('expo-notifications/build/NotificationChannelManager.types');
    const permissions = require('expo-notifications/build/NotificationPermissions') as typeof import('expo-notifications/build/NotificationPermissions');
    const permissionTypes = require('expo-notifications/build/NotificationPermissions.types') as typeof import('expo-notifications/build/NotificationPermissions.types');
    const schedule = require('expo-notifications/build/scheduleNotificationAsync') as typeof import('expo-notifications/build/scheduleNotificationAsync');
    const cancel = require('expo-notifications/build/cancelScheduledNotificationAsync') as typeof import('expo-notifications/build/cancelScheduledNotificationAsync');
    const list = require('expo-notifications/build/getAllScheduledNotificationsAsync') as typeof import('expo-notifications/build/getAllScheduledNotificationsAsync');
    const emitter = require('expo-notifications/build/NotificationsEmitter') as typeof import('expo-notifications/build/NotificationsEmitter');
    const types = require('expo-notifications/build/Notifications.types') as typeof import('expo-notifications/build/Notifications.types');

    return {
      setNotificationHandler: handler.setNotificationHandler,
      setNotificationChannelAsync: channels.setNotificationChannelAsync,
      getPermissionsAsync: permissions.getPermissionsAsync,
      requestPermissionsAsync: permissions.requestPermissionsAsync,
      scheduleNotificationAsync: schedule.scheduleNotificationAsync,
      cancelScheduledNotificationAsync: cancel.cancelScheduledNotificationAsync,
      getAllScheduledNotificationsAsync: list.getAllScheduledNotificationsAsync,
      addNotificationResponseReceivedListener: emitter.addNotificationResponseReceivedListener,
      getLastNotificationResponse: emitter.getLastNotificationResponse,
      clearLastNotificationResponse: emitter.clearLastNotificationResponse,
      SchedulableTriggerInputTypes: types.SchedulableTriggerInputTypes,
      AndroidImportance: channelTypes.AndroidImportance,
      IosAuthorizationStatus: permissionTypes.IosAuthorizationStatus,
    };
  } catch {
    return null;
  }
}

function loadNotifications(): NotificationsApi | null {
  if (isWeb) return null;
  if (cachedNotifications !== undefined) return cachedNotifications;

  if (!canUseLocalNotifications()) {
    cachedNotifications = null;
    return null;
  }

  const loaded = loadLocalSubmodules();
  cachedNotifications = loaded;
  if (loaded && !handlerRegistered) {
    handlerRegistered = true;
    try {
      loaded.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
    } catch {
      // noop
    }
  }
  return loaded;
}

function loadDevice(): typeof DeviceTypes | null {
  if (isWeb || !hasNativeModule('ExpoDevice')) return null;
  try {
    return require('expo-device') as typeof DeviceTypes;
  } catch {
    return null;
  }
}

export function reminderIdentifier(eventId: string): string {
  return `${REMINDER_PREFIX}${eventId}`;
}

/** Instante exacto de disparo: 1 hora antes del inicio del evento. */
export function reminderTriggerDate(event: Pick<AdminEvent, 'startDate'>): Date | null {
  const startMs = new Date(event.startDate).getTime();
  if (Number.isNaN(startMs)) return null;
  return new Date(startMs - ONE_HOUR_MS);
}

/**
 * Crea o asegura el canal Android antes de pedir permiso o programar avisos.
 * En Android 13+ tener el canal creado garantiza que el prompt de permiso
 * aparezca la primera vez que se solicita.
 */
export async function setupNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const notifications = loadNotifications();
  if (!notifications) return;
  try {
    await notifications.setNotificationChannelAsync(EVENT_REMINDER_CHANNEL_ID, {
      name: 'Recordatorios de eventos',
      description: 'Avisos 1 hora antes de que empiece un evento próximo.',
      importance: notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: colors.primary,
    });
  } catch {
    // En entornos sin canal nativo no bloquea la app.
  }
}

async function hasNotificationPermission(notifications: NotificationsApi): Promise<boolean> {
  try {
    const settings = await notifications.getPermissionsAsync();
    return Boolean(
      settings.granted || settings.ios?.status === notifications.IosAuthorizationStatus.PROVISIONAL,
    );
  } catch {
    return false;
  }
}

async function ensureNotificationPermission(notifications: NotificationsApi): Promise<boolean> {
  const device = loadDevice();
  if (__DEV__ && device && !device.isDevice) {
    console.info('[Notificaciones] Dispositivo virtual detectado; los avisos locales siguen activos.');
  }

  await setupNotificationChannel();

  const current = await notifications.getPermissionsAsync();
  if (current.granted || current.ios?.status === notifications.IosAuthorizationStatus.PROVISIONAL) {
    return true;
  }

  if (!current.canAskAgain) {
    const openSettings = await showAlert({
      title: 'Notificaciones desactivadas',
      message:
        'Desactivaste las notificaciones para NFHunter. Si quieres recibir avisos antes de los eventos, actívalas en los ajustes del teléfono.',
      tone: 'info',
      confirmText: 'Abrir ajustes',
      cancelText: 'Seguir sin aviso',
    });
    if (openSettings) void Linking.openSettings();
    return false;
  }

  const agreed = await showAlert({
    title: 'Activar recordatorios',
    message:
      'NFHunter te enviará una notificación local 1 hora antes del inicio del evento para que alcances a llegar y buscar los tags.',
    tone: 'info',
    confirmText: 'Permitir',
    cancelText: 'Ahora no',
  });
  if (!agreed) return false;

  const requested = await notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  });
  if (requested.granted || requested.ios?.status === notifications.IosAuthorizationStatus.PROVISIONAL) {
    return true;
  }

  await showAlert({
    title: 'Recordatorio no activado',
    message: 'Puedes seguir usando NFHunter con normalidad y activar las notificaciones cuando quieras desde Ajustes.',
    tone: 'info',
    confirmText: 'Entendido',
  });
  return false;
}

async function scheduleReminderRequest(
  notifications: NotificationsApi,
  event: AdminEvent,
  triggerDate: Date,
): Promise<string> {
  await setupNotificationChannel();
  return notifications.scheduleNotificationAsync({
    identifier: reminderIdentifier(event.id),
    content: {
      title: 'La cacería está por empezar',
      body: `«${event.name}» empieza en 1 hora. Abre el mapa y sal a buscar los tags.`,
      sound: true,
      color: colors.primary,
      data: {
        eventId: event.id,
        eventName: event.name,
        startDate: event.startDate,
        endDate: event.endDate,
        isActive: event.isActive,
      } satisfies ReminderData,
    },
    trigger: {
      type: notifications.SchedulableTriggerInputTypes.DATE,
      date: triggerDate,
      ...(Platform.OS === 'android' ? { channelId: EVENT_REMINDER_CHANNEL_ID } : {}),
    },
  });
}

async function cancelByIdentifier(notifications: NotificationsApi, identifier: string): Promise<void> {
  try {
    await notifications.cancelScheduledNotificationAsync(identifier);
  } catch {
    // Si ya había expirado o no existía, no hay error que propagar.
  }
}

export async function getScheduledEventReminders(): Promise<NotificationsTypes.NotificationRequest[]> {
  const notifications = loadNotifications();
  if (!notifications) return [];
  try {
    const all = await notifications.getAllScheduledNotificationsAsync();
    return all.filter((req) => req.identifier.startsWith(REMINDER_PREFIX));
  } catch {
    return [];
  }
}

/** Programa el aviso 1 hora antes para un evento próximo. */
export async function scheduleEventReminder(event: AdminEvent): Promise<ScheduleReminderResult> {
  if (isWeb) {
    await showAlert({
      title: 'No disponible en web',
      message: 'Los recordatorios locales funcionan en la app instalada en Android o iOS.',
      tone: 'info',
      confirmText: 'Entendido',
    });
    return { status: 'unavailable' };
  }

  const notifications = loadNotifications();
  if (!notifications) return { status: 'native-unavailable' };

  if (!event.isActive || eventPhase(event) !== 'upcoming') {
    return { status: 'unavailable' };
  }

  const triggerAt = reminderTriggerDate(event);
  if (!triggerAt || triggerAt.getTime() <= Date.now()) {
    return { status: 'too-soon' };
  }

  const granted = await ensureNotificationPermission(notifications);
  if (!granted) return { status: 'denied' };

  try {
    await scheduleReminderRequest(notifications, event, triggerAt);
    return { status: 'scheduled', triggerAt };
  } catch (error) {
    if (__DEV__) console.warn('[Notificaciones] Error al programar:', error);
    return { status: 'unavailable' };
  }
}

/** Cancela el recordatorio programado de un evento. */
export async function cancelEventReminder(eventId: string): Promise<void> {
  const notifications = loadNotifications();
  if (!notifications) return;
  await cancelByIdentifier(notifications, reminderIdentifier(eventId));
}

function readReminderData(request: NotificationsTypes.NotificationRequest): ReminderData {
  return (request.content.data ?? {}) as ReminderData;
}

async function syncRequestWithEvent(
  notifications: NotificationsApi,
  request: NotificationsTypes.NotificationRequest,
  event: AdminEvent | undefined,
  canReschedule: boolean,
): Promise<Date | null> {
  const triggerAt = event ? reminderTriggerDate(event) : null;

  // Si el evento se borró, se desactivó, ya comenzó/terminó o ya pasó el margen
  // de espera de alarma inexacta en Android, se cancela el recordatorio.
  if (
    !event ||
    !event.isActive ||
    eventPhase(event) !== 'upcoming' ||
    !triggerAt ||
    triggerAt.getTime() + INEXACT_ALARM_GRACE_MS <= Date.now()
  ) {
    await cancelByIdentifier(notifications, request.identifier);
    return null;
  }

  const data = readReminderData(request);
  if (data.startDate !== event.startDate || data.eventName !== event.name) {
    if (canReschedule) {
      await scheduleReminderRequest(notifications, event, triggerAt);
      return triggerAt;
    }
    await cancelByIdentifier(notifications, request.identifier);
    return null;
  }

  return triggerAt;
}

/**
 * Reconcilia todos los recordatorios programados contra la lista actual de
 * eventos: cancela los eliminados/inactivos/vencidos y reprograma los editados.
 */
export async function reconcileEventReminders(events: AdminEvent[]): Promise<void> {
  const notifications = loadNotifications();
  if (!notifications) return;

  const scheduled = await getScheduledEventReminders();
  if (scheduled.length === 0) return;

  const eventsById = new Map(events.map((event) => [event.id, event]));
  const canReschedule = await hasNotificationPermission(notifications);

  await Promise.all(
    scheduled.map((request) => {
      const data = readReminderData(request);
      const eventId = data.eventId ? String(data.eventId) : request.identifier.slice(REMINDER_PREFIX.length);
      return syncRequestWithEvent(notifications, request, eventsById.get(eventId), canReschedule);
    }),
  );
}

/**
 * Verifica y reconcilia únicamente el recordatorio de un evento concreto (por
 * ejemplo tras editarlo o al entrar a su pantalla de detalle).
 */
export async function reconcileSingleEventReminder(event: AdminEvent): Promise<Date | null> {
  const notifications = loadNotifications();
  if (!notifications) return null;

  const scheduled = await getScheduledEventReminders();
  const target = scheduled.find((request) => request.identifier === reminderIdentifier(event.id));
  if (!target) return null;

  const canReschedule = await hasNotificationPermission(notifications);
  return syncRequestWithEvent(notifications, target, event, canReschedule);
}

/** Reconciliación silenciosa al abrir la app o volver a primer plano. */
export async function syncEventReminders(): Promise<void> {
  if (!loadNotifications()) return;
  const scheduled = await getScheduledEventReminders();
  if (scheduled.length === 0) return;
  try {
    const events = await listEvents();
    await reconcileEventReminders(events);
  } catch {
    // Sin conexión o ante error temporal no se borran recordatorios válidos;
    // se volverán a validar apenas carguen los eventos.
  }
}

/** Saca el `eventId` de una notificación tocada, si pertenece a un evento. */
export function extractEventIdFromResponse(
  response: NotificationsTypes.NotificationResponse | null | undefined,
): string | null {
  if (!response) return null;
  const request = response.notification.request;
  const data = readReminderData(request);
  if (typeof data.eventId === 'string' && data.eventId) return data.eventId;
  if (typeof data.eventId === 'number') return String(data.eventId);
  if (request.identifier.startsWith(REMINDER_PREFIX)) {
    const id = request.identifier.slice(REMINDER_PREFIX.length);
    return id || null;
  }
  return null;
}

/** Si la app abrió por tocar una notificación (arranque en frío), devuelve y limpia su `eventId`. */
export function consumeInitialNotificationEventId(): string | null {
  const notifications = loadNotifications();
  if (!notifications) return null;
  try {
    const eventId = extractEventIdFromResponse(notifications.getLastNotificationResponse());
    if (eventId) notifications.clearLastNotificationResponse();
    return eventId;
  } catch {
    return null;
  }
}

/** Suscribe un callback a los toques de notificaciones mientras la app vive. */
export function subscribeNotificationTaps(onEventId: (eventId: string) => void): () => void {
  const notifications = loadNotifications();
  if (!notifications) return () => undefined;
  try {
    const subscription = notifications.addNotificationResponseReceivedListener((response) => {
      const eventId = extractEventIdFromResponse(response);
      if (!eventId) return;
      try {
        notifications.clearLastNotificationResponse();
      } catch {
        // noop
      }
      onEventId(eventId);
    });
    return () => subscription.remove();
  } catch {
    return () => undefined;
  }
}
