import { Tabs } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { FaceIcon, SyncIcon, VideoIcon } from '../../components/Icons'
import { font, useUI } from '../../lib/ui'

export default function TabsLayout () {
  const { c, dark } = useUI()
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Tabs screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.text,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.hair, borderTopWidth: 0.5 },
        tabBarLabelStyle: { fontFamily: font, fontSize: 11, fontWeight: '600' }
      }}>
        <Tabs.Screen name="index" options={{ title: 'Check-in', tabBarIcon: ({ color }) => <FaceIcon color={color} /> }} />
        <Tabs.Screen name="vlog" options={{ title: 'Vlog', tabBarIcon: ({ color }) => <VideoIcon color={color} /> }} />
        <Tabs.Screen name="status" options={{ title: 'Sync', tabBarIcon: ({ color }) => <SyncIcon color={color} /> }} />
      </Tabs>
    </>
  )
}
