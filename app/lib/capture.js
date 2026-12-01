import * as Location from 'expo-location'

// Current position, or { error } if permission is denied / no fix. Never throws.
export async function readLocation () {
  try {
    const perm = await Location.requestForegroundPermissionsAsync()
    if (perm.status !== 'granted') return { error: 'Location permission was not granted' }
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Location timed out')), 15000))
    ])
    return {
      latitude: pos.coords.latitude, longitude: pos.coords.longitude,
      accuracy: pos.coords.accuracy ?? null, altitude: pos.coords.altitude ?? null,
      captured_at: new Date(pos.timestamp || Date.now()).toISOString()
    }
  } catch (e) {
    return { error: String(e.message || e) }
  }
}
