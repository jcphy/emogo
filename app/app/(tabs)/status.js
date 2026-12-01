import { useCallback, useEffect, useState } from 'react'
import { Linking, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { flush, getParticipant, getStatus, onChange, setParticipant } from '../../lib/sync'
import { scheduleReminders } from '../../lib/reminders'
import { API_URL, EXPORT_KEY } from '../../lib/config'
import { colors, s } from '../../lib/ui'

const LABELS = { sentiments: 'Moods', gps: 'Locations', vlogs: 'Vlogs' }

export default function Status () {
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

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Text style={s.h1}>Sync status</Text>
      <View style={s.card}>
        <Text style={s.h2}>Uploaded to the server</Text>
        {st && Object.keys(LABELS).map((k) => (
          <View key={k} style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={s.p}>{LABELS[k]}</Text>
            <Text style={s.p}>{st.stats[k]} uploaded{st.pending[k] ? `  ·  ${st.pending[k]} waiting` : ''}</Text>
          </View>
        ))}
        <Text style={s.p}>Last upload: {st?.stats.lastSyncAt ? new Date(st.stats.lastSyncAt).toLocaleString() : 'not yet'}</Text>
        {!!st?.stats.lastError && <Text style={[s.p, { color: colors.warn }]}>Last problem: {st.stats.lastError}</Text>}
        <TouchableOpacity style={[s.btn, busy && { opacity: 0.5 }]} disabled={busy} onPress={syncNow}>
          <Text style={s.btnText}>{busy ? 'Uploading…' : `Sync now${st?.queueLength ? ` (${st.queueLength} waiting)` : ''}`}</Text>
        </TouchableOpacity>
        <Text style={s.p}>The server may take up to a minute to wake up on the first upload.</Text>
      </View>

      <View style={s.card}>
        <Text style={s.h2}>Participant ID</Text>
        <TextInput style={s.input} value={who} onChangeText={setWho} autoCapitalize="none" onEndEditing={() => setParticipant(who)} />
        <Text style={s.p}>Used instead of your name. Change it before your first record if you like.</Text>
      </View>

      <View style={s.card}>
        <Text style={s.h2}>Reminders</Text>
        <TouchableOpacity style={[s.btn, s.btnGhost]} onPress={remind}><Text style={[s.btnText, s.btnGhostText]}>Turn on daily reminders</Text></TouchableOpacity>
        {!!note && <Text style={s.p}>{note}</Text>}
      </View>

      <View style={s.card}>
        <Text style={s.h2}>Server</Text>
        <Text style={s.p}>{API_URL || 'EXPO_PUBLIC_API_URL is not set in this build'}</Text>
        {!!exportUrl && (
          <TouchableOpacity style={[s.btn, s.btnGhost]} onPress={() => Linking.openURL(exportUrl)}>
            <Text style={[s.btnText, s.btnGhostText]}>Open the data export page</Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  )
}
