import { useCallback, useEffect, useRef, useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera'
import { useFocusEffect } from 'expo-router'
import { enqueue } from '../../lib/sync'
import { colors, s } from '../../lib/ui'

const MAX_SECONDS = 10

export default function Vlog () {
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
    try {
      const startIso = new Date().toISOString()
      const video = await cam.current.recordAsync({ maxDuration: MAX_SECONDS }) // resolves when stopped or the limit is hit
      const seconds = Math.min(MAX_SECONDS, (Date.now() - startedAt.current) / 1000)
      if (video?.uri) {
        await enqueue('vlogs', { duration_s: Math.round(seconds * 10) / 10, captured_at: startIso }, video.uri)
        setMsg('Vlog saved ✓ (uploading in the background)')
      } else setMsg('Nothing was recorded.')
    } catch (e) { setMsg('Recording failed: ' + (e.message || e)) } finally { setRecording(false) }
  }
  const stop = () => { try { cam.current?.stopRecording() } catch {} }

  if (!camPerm || !micPerm) return <View style={s.screen} />
  if (!camPerm.granted || !micPerm.granted) {
    return (
      <View style={[s.screen, s.content]}>
        <Text style={s.h1}>Vlog</Text>
        <View style={s.card}>
          <Text style={s.p}>EmoGo needs the camera and microphone to record a short vlog (max {MAX_SECONDS} seconds).</Text>
          <TouchableOpacity style={s.btn} onPress={async () => { await requestCam(); await requestMic() }}>
            <Text style={s.btnText}>Allow camera & microphone</Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  return (
    <View style={[s.screen, { backgroundColor: '#000' }]}>
      {active && (
        <CameraView ref={cam} style={{ flex: 1 }} mode="video" facing={facing} videoQuality="480p"
          onCameraReady={() => setReady(true)} />
      )}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 28, alignItems: 'center', gap: 10 }}>
        {!!msg && <Text style={{ color: '#fff', backgroundColor: 'rgba(0,0,0,0.6)', padding: 8, borderRadius: 8 }}>{msg}</Text>}
        {recording && <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700' }}>● {left}s</Text>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 24 }}>
          <TouchableOpacity disabled={recording} onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))}
            style={{ padding: 12, opacity: recording ? 0.3 : 1 }}>
            <Text style={{ color: '#fff', fontSize: 28 }}>🔄</Text>
          </TouchableOpacity>
          <TouchableOpacity disabled={!ready} onPress={recording ? stop : start} accessibilityLabel={recording ? 'Stop recording' : 'Start recording'}
            style={{ width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: ready ? 1 : 0.4 }}>
            <View style={{ width: recording ? 28 : 56, height: recording ? 28 : 56, borderRadius: recording ? 6 : 28, backgroundColor: '#e11d48' }} />
          </TouchableOpacity>
          <View style={{ width: 52 }} />
        </View>
      </View>
    </View>
  )
}
