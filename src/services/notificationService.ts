import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const REMINDER_CHANNEL_ID = 'petpal-reminders';
let handlerConfigured = false;

export interface ScheduleReminderInput {
  title: string;
  body: string;
  triggerDate: Date;
  data?: Record<string, string>;
}

export type ScheduleReminderResult =
  | { status: 'scheduled'; notificationId: string }
  | { status: 'past_date' }
  | { status: 'permission_denied' }
  | { status: 'unsupported' }
  | { status: 'error' };

export function configureNotifications(): void {
  if (Platform.OS === 'web' || handlerConfigured) return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    handlerConfigured = true;
  } catch {
    // Ignore in environments without notification support
  }
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: 'Pet Care Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#E84D4D',
    });
  } catch {
    // Non-blocking
  }
}

export async function getNotificationPermissionStatus(): Promise<{
  granted: boolean;
  canAskAgain: boolean;
}> {
  if (Platform.OS === 'web') {
    return { granted: false, canAskAgain: false };
  }
  try {
    const settings = await Notifications.getPermissionsAsync();
    return {
      granted: settings.status === 'granted',
      canAskAgain: settings.canAskAgain ?? true,
    };
  } catch {
    return { granted: false, canAskAgain: false };
  }
}

export async function requestNotificationPermission(): Promise<{
  granted: boolean;
  canAskAgain: boolean;
}> {
  if (Platform.OS === 'web') {
    return { granted: false, canAskAgain: false };
  }
  configureNotifications();
  await ensureAndroidChannel();

  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') {
      return { granted: true, canAskAgain: true };
    }
    const requested = await Notifications.requestPermissionsAsync();
    return {
      granted: requested.status === 'granted',
      canAskAgain: requested.canAskAgain ?? false,
    };
  } catch {
    return { granted: false, canAskAgain: false };
  }
}

export async function scheduleReminderNotification(
  input: ScheduleReminderInput
): Promise<ScheduleReminderResult> {
  if (Platform.OS === 'web') {
    return { status: 'unsupported' };
  }

  // Avoid scheduling reminders for past dates/times
  if (input.triggerDate.getTime() <= Date.now() + 5000) {
    return { status: 'past_date' };
  }

  const permission = await requestNotificationPermission();
  if (!permission.granted) {
    return { status: 'permission_denied' };
  }

  try {
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: input.title,
        body: input.body,
        sound: true,
        data: input.data,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: input.triggerDate,
        channelId: Platform.OS === 'android' ? REMINDER_CHANNEL_ID : undefined,
      },
    });

    return { status: 'scheduled', notificationId };
  } catch {
    return { status: 'error' };
  }
}

export async function cancelScheduledNotification(
  notificationId: string | null | undefined
): Promise<void> {
  if (!notificationId || Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Notification may already have fired or been cleared by OS
  }
}

export async function cancelMultipleNotifications(
  notificationIds: (string | null | undefined)[]
): Promise<void> {
  await Promise.all(
    notificationIds.filter(Boolean).map((id) => cancelScheduledNotification(id))
  );
}
