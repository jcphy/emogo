import { useEffect } from 'react'
import { AppState } from 'react-native'
import { Stack } from 'expo-router'
import { flush } from '../lib/sync'
import { scheduleReminders } from '../lib/reminders'

export default function RootLayout () {
  useEffect(() => {
    flush() // upload anything left over from last time
    scheduleReminders() // 4 local reminders a day (no server needed)
    const timer = setInterval(flush, 60000) // retry failed uploads every minute
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') flush() })
    return () => { clearInterval(timer); sub.remove() }
  }, [])
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
    </Stack>
  )
}
