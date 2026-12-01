import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false })
})

export const REMINDER_HOURS = [10, 14, 18, 21]

// Local notifications (no server needed). Safe to call repeatedly: it replaces the old schedule.
export async function scheduleReminders () {
  try {
    const perm = await Notifications.requestPermissionsAsync()
    if (!perm.granted) return { ok: false, reason: 'Notification permission was not granted' }
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'EmoGo reminders', importance: Notifications.AndroidImportance.DEFAULT })
    }
    await Notifications.cancelAllScheduledNotificationsAsync()
    for (const hour of REMINDER_HOURS) {
      await Notifications.scheduleNotificationAsync({
        content: { title: 'EmoGo', body: 'How are you feeling right now? Take a moment to check in.' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0, channelId: 'default' }
      })
    }
    return { ok: true }
  } catch (e) {
    return { ok: false, reason: String(e.message || e) }
  }
}

export async function cancelReminders () {
  try { await Notifications.cancelAllScheduledNotificationsAsync() } catch {}
}
