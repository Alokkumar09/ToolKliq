import notifee, {
  AndroidImportance,
  EventType,
  RepeatFrequency,
  TriggerType,
  type Event,
} from '@notifee/react-native';
import { Platform } from 'react-native';
import { APP_NAME, FEATURE_FLAGS } from '../config/appConfig';
import { FileExport } from '../native/ToolKliqNative';
import { formatKB } from '../utils/formatters';

const DOWNLOAD_CHANNEL_ID = 'toolkliq_downloads';
const REMINDER_CHANNEL_ID = 'toolkliq_reminders';
const REMINDER_NOTIFICATION_ID = 'toolkliq_offline_reminder';

let initialized = false;

export async function initNotifications(): Promise<void> {
  if (!FEATURE_FLAGS.ENABLE_NOTIFICATIONS || Platform.OS !== 'android' || initialized) {
    return;
  }
  try {
    await notifee.createChannel({
      id: DOWNLOAD_CHANNEL_ID,
      name: 'Saved Files',
      description: 'Lets you know when a file is saved to your phone',
      importance: AndroidImportance.HIGH,
    });
    await notifee.createChannel({
      id: REMINDER_CHANNEL_ID,
      name: 'Friendly Reminders',
      description: 'Optional weekly reminder for your form photos & PDFs',
      importance: AndroidImportance.DEFAULT,
    });
    initialized = true;
  } catch {
    // Notification channel creation must never block offline app usage.
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!FEATURE_FLAGS.ENABLE_NOTIFICATIONS || Platform.OS !== 'android') {
    return false;
  }
  try {
    const settings = await notifee.requestPermission();
    return settings.authorizationStatus >= 1;
  } catch {
    return false;
  }
}

export async function showDownloadCompleteNotification(params: {
  fileName: string;
  bytes: number;
  uri: string;
  mimeType: string;
  locationLabel: string;
  enabled: boolean;
}): Promise<void> {
  if (!FEATURE_FLAGS.ENABLE_NOTIFICATIONS || !params.enabled || Platform.OS !== 'android') {
    return;
  }
  try {
    await initNotifications();
    const sizeText = formatKB(params.bytes);
    await notifee.displayNotification({
      title: `Saved · ${sizeText}`,
      body: `${params.fileName} → ${params.locationLabel}`,
      data: {
        action: 'open_file',
        uri: params.uri,
        mimeType: params.mimeType,
        fileName: params.fileName,
      },
      android: {
        channelId: DOWNLOAD_CHANNEL_ID,
        smallIcon: 'ic_launcher',
        pressAction: { id: 'default' },
        actions: [
          {
            title: 'Open',
            pressAction: { id: 'open_file' },
          },
          {
            title: 'Share',
            pressAction: { id: 'share_file' },
          },
        ],
      },
    });
  } catch {
    // Gracefully skip if user revoked notification permission.
  }
}

export async function syncOfflineReminder(enabled: boolean): Promise<void> {
  if (!FEATURE_FLAGS.ENABLE_NOTIFICATIONS || Platform.OS !== 'android') {
    return;
  }
  try {
    await notifee.cancelTriggerNotification(REMINDER_NOTIFICATION_ID);
    if (!enabled) {
      return;
    }
    await initNotifications();
    const nextTrigger = new Date();
    nextTrigger.setDate(nextTrigger.getDate() + 1);
    nextTrigger.setHours(18, 30, 0, 0);

    await notifee.createTriggerNotification(
      {
        id: REMINDER_NOTIFICATION_ID,
        title: `${APP_NAME} · Ready Anytime`,
        body: 'Resize exam photos or join PDFs anytime — fast & private on your phone.',
        android: {
          channelId: REMINDER_CHANNEL_ID,
          smallIcon: 'ic_launcher',
          pressAction: { id: 'default' },
        },
      },
      {
        type: TriggerType.TIMESTAMP,
        timestamp: nextTrigger.getTime(),
        repeatFrequency: RepeatFrequency.WEEKLY,
      },
    );
  } catch {
    // Safe offline no-op.
  }
}

export async function handleNotificationEvent(event: Event): Promise<void> {
  if (!FEATURE_FLAGS.ENABLE_NOTIFICATIONS) {
    return;
  }
  if (event.type !== EventType.PRESS && event.type !== EventType.ACTION_PRESS) {
    return;
  }
  const data = event.detail.notification?.data;
  const uri = typeof data?.uri === 'string' ? data.uri : '';
  const mimeType = typeof data?.mimeType === 'string' ? data.mimeType : '*/*';
  if (!uri) {
    return;
  }
  try {
    const pressId = event.detail.pressAction?.id;
    if (pressId === 'share_file') {
      await FileExport.shareFile(uri, mimeType);
    } else {
      await FileExport.openFile(uri, mimeType);
    }
  } catch {
    // Ignore if target file was removed externally.
  }
}

export function subscribeNotificationForegroundEvents(): () => void {
  if (!FEATURE_FLAGS.ENABLE_NOTIFICATIONS || Platform.OS !== 'android') {
    return () => {};
  }
  return notifee.onForegroundEvent(handleNotificationEvent);
}
