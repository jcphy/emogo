import { Text } from 'react-native'
import { Tabs } from 'expo-router'
import { colors } from '../../lib/ui'

const icon = (e) => ({ focused }) => <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{e}</Text>

export default function TabsLayout () {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.accent, headerTitleAlign: 'center' }}>
      <Tabs.Screen name="index" options={{ title: 'Check-in', tabBarIcon: icon('😊') }} />
      <Tabs.Screen name="vlog" options={{ title: 'Vlog', tabBarIcon: icon('🎥') }} />
      <Tabs.Screen name="status" options={{ title: 'Status', tabBarIcon: icon('☁️') }} />
    </Tabs>
  )
}
