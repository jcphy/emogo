import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Easing, Pressable, View } from 'react-native'
import { Text } from '../../components/Text'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera'
import { useFocusEffect } from 'expo-router'
import { enqueue } from '../../lib/sync'
import { useUI } from '../../lib/ui'

const MAX_SECONDS = 10

export default function Vlog () {
  const { c, s } = useUI()
  const insets = useSafeAreaInsets()
  const bar = useRef(new Animated.Value(0)).current
  const [camPerm, requestCam] = useCameraPermissions()
  const [micPerm, requestMic] = useMicrophonePermissions()
  const [active, setActive] = useState(false) // only keep the camera on while this tab is visible
  const [facing, setFacing] = useState('front')
  const [ready, setReady] = useState(false)
  const [recording, setRecording] = useState(false)
  const [left, setLeft] = useState(MAX_SECONDS)
  const [msg, setMsg] = useState('')
  const cam = useRef(null)
  const startedAt = useRef(0)

  useFocusEffect(useCallback(() => { setActive(true); return () => { setActive(false); setReady(false) } }, []))

  useEffect(() => {
    if (!recording) return
    const t = setInterval(() => setLeft((v) => Math.max(0, v - 1)), 1000)
    return () => clearInterval(t)
  }, [recording])

  async function start () {
    if (!cam.current || recording) return
    setMsg(''); setLeft(MAX_SECONDS); setRecording(true)
    startedAt.current = Date.now()
    bar.setValue(0)
    Animated.timing(bar, { toValue: 1, duration: MAX_SECONDS * 1000, easing: Easing.linear, useNativeDriver: false }).start()
    try {
      const startIso = new Date().toISOString()
      const video = await cam.current.recordAsync({ maxDuration: MAX_SECONDS }) // resolves when stopped or the limit is hit
      const seconds = Math.min(MAX_SECONDS, (Date.now() - startedAt.current) / 1000)
      if (video?.uri) {
        await enqueue('vlogs', { duration_s: Math.round(seconds * 10) / 10, captured_at: startIso }, video.uri)
        setMsg('Vlog saved. Uploading in the background.')
      } else setMsg('Nothing was recorded.')
    } catch (e) { setMsg('Recording failed: ' + (e.message || e)) } finally { setRecording(false); bar.stopAnimation(); bar.setValue(0) }
  }
  const stop = () => { try { cam.current?.stopRecording() } catch {} }

  if (!camPerm || !micPerm) return <View style={s.screen} />
  if (!camPerm.granted || !micPerm.granted) {
    return (
      <View style={[s.screen, s.content, { paddingTop: insets.top + 28, justifyContent: 'center', flex: 1 }]}>
        <Text style={s.title}>A ten-second look at your day</Text>
        <Text style={s.body}>EmoGo needs the camera and microphone to record a short vlog (up to {MAX_SECONDS} seconds).</Text>
        <Pressable style={({ pressed }) => [s.btn, pressed && { opacity: 0.8 }]} onPress={async () => { await requestCam(); await requestMic() }}>
          <Text style={s.btnText}>Allow camera and microphone</Text>
        </Pressable>
      </View>
    )
  }

  const pill = { backgroundColor: 'rgba(20,17,15,0.55)', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 }
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {active && (
        <CameraView ref={cam} style={{ flex: 1 }} mode="video" facing={facing} videoQuality="480p"
          onCameraReady={() => setReady(true)} />
      )}
      <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + 8, left: 22, right: 22, gap: 10, alignItems: 'center' }}>
        <View style={{ height: 3, alignSelf: 'stretch', borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' }}>
          <Animated.View style={{ height: 3, backgroundColor: c.accent, width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
        </View>
        {recording
          ? <View style={[pill, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.accent }} /><Text style={{ color: '#fff', fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] }}>0:{String(left).padStart(2, '0')}</Text></View>
          : <View style={pill}><Text style={{ color: '#fff', fontSize: 14 }}>Up to {MAX_SECONDS} seconds</Text></View>}
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 24, alignItems: 'center', gap: 16 }}>
        {!!msg && <View style={pill}><Text style={{ color: '#fff', fontSize: 14 }}>{msg}</Text></View>}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch', paddingHorizontal: 36 }}>
          <View style={{ width: 72 }} />
          <Pressable disabled={!ready} onPress={recording ? stop : start} accessibilityRole="button" accessibilityLabel={recording ? 'Stop recording' : 'Start recording'}
            style={{ width: 80, height: 80, borderRadius: 40, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: ready ? 1 : 0.4 }}>
            <View style={{ width: recording ? 28 : 58, height: recording ? 28 : 58, borderRadius: recording ? 7 : 29, backgroundColor: c.accent }} />
          </Pressable>
          <Pressable disabled={recording} onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))} accessibilityRole="button" accessibilityLabel="Flip camera"
            style={[pill, { width: 72, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: recording ? 0.3 : 1 }]}>
            <Text style={{ color: '#fff', fontSize: 14, fontWeight: '600' }}>Flip</Text>
          </Pressable>
        </View>
      </View>
    </View>
  )
}
