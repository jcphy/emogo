import { useCallback, useEffect, useState } from 'react'
import { Linking, Pressable, ScrollView, TextInput, View } from 'react-native'
import { Text } from '../../components/Text'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { flush, getParticipant, getStatus, onChange, setParticipant } from '../../lib/sync'
import { scheduleReminders } from '../../lib/reminders'
import { API_URL, EXPORT_KEY } from '../../lib/config'
import { useUI } from '../../lib/ui'

const LABELS = { sentiments: 'Moods', gps: 'Locations', vlogs: 'Vlogs' }

export default function Status () {
  const { c, s } = useUI()
  const insets = useSafeAreaInsets()
  const [st, setSt] = useState(null)
  const [who, setWho] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  const refresh = useCallback(async () => { setSt(await getStatus()) }, [])
  useEffect(() => { refresh(); getParticipant().then(setWho); return onChange(refresh) }, [refresh])

  async function syncNow () { setBusy(true); await flush(); await refresh(); setBusy(false) }
  async function remind () {
    const r = await scheduleReminders()
    setNote(r.ok ? 'Reminders set for 10:00, 14:00, 18:00 and 21:00 every day.' : 'Could not set reminders: ' + r.reason)
  }
  const exportUrl = API_URL ? `${API_URL}/export${EXPORT_KEY ? '?key=' + EXPORT_KEY : ''}` : ''
  const waiting = st?.queueLength || 0

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, { paddingTop: insets.top + 28 }]} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 6 }}>
        <Text style={s.title}>{waiting ? `${waiting} waiting to upload` : 'Everything is uploaded'}</Text>
        <Text style={s.p}>Last upload: {st?.stats.lastSyncAt ? new Date(st.stats.lastSyncAt).toLocaleString() : 'not yet'}</Text>
      </View>

      <View style={s.group}>
        {st && Object.keys(LABELS).map((k, i) => (
          <View key={k} style={{ gap: 14 }}>
            {i > 0 && <View style={s.rule} />}
            <View style={s.row}>
              <Text style={s.body}>{LABELS[k]}</Text>
              <Text style={[s.body, { fontVariant: ['tabular-nums'] }]}>
                {st.stats[k]} <Text style={s.p}>uploaded</Text>
                {st.pending[k] ? <Text style={{ color: c.warn }}>  ·  {st.pending[k]} waiting</Text> : null}
              </Text>
            </View>
          </View>
        ))}
        {!!st?.stats.lastError && <Text style={[s.p, { color: c.warn }]}>Last problem: {st.stats.lastError}</Text>}
      </View>

      <View style={{ gap: 10 }}>
        <Pressable style={({ pressed }) => [s.btn, busy && { opacity: 0.45 }, pressed && { opacity: 0.8 }]} disabled={busy} onPress={syncNow}>
          <Text style={s.btnText}>{busy ? 'Uploading…' : 'Sync now'}</Text>
        </Pressable>
        <Text style={[s.p, { textAlign: 'center' }]}>The server can take up to a minute to wake on the first upload.</Text>
      </View>

      <View style={{ gap: 10 }}>
        <Text style={s.h2}>Participant ID</Text>
        <TextInput style={s.input} value={who} onChangeText={setWho} autoCapitalize="none" onEndEditing={() => setParticipant(who)} />
        <Text style={s.p}>Used instead of your name. Change it before your first entry if you like.</Text>
      </View>

      <View style={{ gap: 10 }}>
        <Text style={s.h2}>Reminders</Text>
        <Pressable style={({ pressed }) => [s.btn, s.btnGhost, pressed && { opacity: 0.7 }]} onPress={remind}>
          <Text style={[s.btnText, s.btnGhostText]}>Turn on daily reminders</Text>
        </Pressable>
        {!!note && <Text style={s.p}>{note}</Text>}
      </View>

      <View style={{ gap: 10 }}>
        <Text style={s.h2}>Server</Text>
        <Text style={s.p} selectable>{API_URL || 'EXPO_PUBLIC_API_URL is not set in this build'}</Text>
        {!!exportUrl && (
          <Pressable style={({ pressed }) => [s.btn, s.btnGhost, pressed && { opacity: 0.7 }]} onPress={() => Linking.openURL(exportUrl)}>
            <Text style={[s.btnText, s.btnGhostText]}>Open the data export page</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  )
}
