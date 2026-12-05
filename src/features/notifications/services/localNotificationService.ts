import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { LocalNotificationSchema } from '@capacitor/local-notifications';
import type { ClassScheduleItem, ScheduleEvent, TaskItem } from '@/store/useDayflowStore';
import { buildNotificationPlan } from './notificationPlanner';

const CHANNEL_ID = 'dayora-reminders';
const MANAGED_ID_MIN = 1_000_000_000;
const MANAGED_ID_MAX = 1_300_000_000;

export async function requestLocalNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  const current = await LocalNotifications.checkPermissions();
  if (current.display === 'granted') return true;
  const requested = await LocalNotifications.requestPermissions();
  return requested.display === 'granted';
}

export async function cancelDayoraNotifications(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const pending = await LocalNotifications.getPending();
  const managed = pending.notifications
    .filter((notification) => notification.id >= MANAGED_ID_MIN && notification.id < MANAGED_ID_MAX)
    .map((notification) => ({ id: notification.id }));
  if (managed.length) await LocalNotifications.cancel({ notifications: managed });
}

export async function syncDayoraNotifications(
  tasks: readonly TaskItem[],
  events: readonly ScheduleEvent[],
  classes: readonly ClassScheduleItem[],
  rotationAnchorDate: string,
): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;
  const permission = await LocalNotifications.checkPermissions();
  if (permission.display !== 'granted') return 0;

  if (Capacitor.getPlatform() === 'android') {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Dayora reminders',
      description: 'Task deadlines and class start reminders',
      importance: 4,
      vibration: true,
      lights: false,
    });
  }

  await cancelDayoraNotifications();
  const plan = buildNotificationPlan(tasks, events, classes, new Date(), rotationAnchorDate);
  const notifications = plan.map((item) => ({
    id: item.id,
    title: item.title,
    body: item.body,
    channelId: CHANNEL_ID,
    isExactNotification: false,
    schedule: item.schedule.kind === 'at'
      ? { at: item.schedule.at }
      : { on: { weekday: item.schedule.weekday, hour: item.schedule.hour, minute: item.schedule.minute, second: 0 } },
  } as LocalNotificationSchema));

  if (notifications.length) await LocalNotifications.schedule({ notifications });
  return notifications.length;
}

export async function sendTestNotification(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  const granted = await requestLocalNotificationPermission();
  if (!granted) return false;

  if (Capacitor.getPlatform() === 'android') {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Dayora reminders',
      description: 'Task deadlines, events and class start reminders',
      importance: 4,
      vibration: true,
      lights: false,
    });
  }

  await LocalNotifications.schedule({
    notifications: [{
      id: 1_500_000_000 + (Date.now() % 100_000_000),
      title: 'Dayora reminders are working',
      body: 'Your local notification test was scheduled by this device.',
      channelId: CHANNEL_ID,
      schedule: { at: new Date(Date.now() + 2_000) },
      isExactNotification: false,
    }],
  });
  return true;
}
