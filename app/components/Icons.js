import { View } from 'react-native'

// Tiny line icons drawn with plain Views (no icon-font dependency). One stroke weight: 2.
export function FaceIcon ({ color, size = 24 }) {
  const w = 2
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: w, borderColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', gap: size * 0.26, marginTop: -size * 0.04 }}>
        <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: color }} />
        <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: color }} />
      </View>
      <View style={{ width: size * 0.4, height: size * 0.2, borderBottomWidth: w, borderLeftWidth: w, borderRightWidth: w, borderColor: color, borderBottomLeftRadius: size, borderBottomRightRadius: size, marginTop: size * 0.06 }} />
    </View>
  )
}

export function VideoIcon ({ color, size = 24 }) {
  const w = 2
  return (
    <View style={{ width: size, height: size, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size * 0.66, height: size * 0.56, borderRadius: 5, borderWidth: w, borderColor: color }} />
      <View style={{ width: 0, height: 0, marginLeft: 1, borderTopWidth: size * 0.15, borderBottomWidth: size * 0.15, borderRightWidth: size * 0.22, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: color }} />
    </View>
  )
}

export function SyncIcon ({ color, size = 24 }) {
  const w = 2
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: w, borderColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size * 0.3, height: size * 0.3, borderTopWidth: w, borderLeftWidth: w, borderColor: color, transform: [{ rotate: '45deg' }, { translateY: size * 0.04 }, { translateX: size * 0.04 }] }} />
      <View style={{ position: 'absolute', width: w, height: size * 0.38, backgroundColor: color, top: size * 0.3 }} />
    </View>
  )
}
