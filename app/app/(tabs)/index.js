import { useState } from 'react'
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { enqueue } from '../../lib/sync'
import { readLocation } from '../../lib/capture'
import { colors, s } from '../../lib/ui'

const MOODS = [
  { score: 1, emoji: '😞', label: 'Very low' },
  { score: 2, emoji: '🙁', label: 'Low' },
  { score: 3, emoji: '😐', label: 'Okay' },
  { score: 4, emoji: '🙂', label: 'Good' },
  { score: 5, emoji: '😄', label: 'Great' }
]

export default function CheckIn () {
  const [score, setScore] = useState(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  async function saveMood () {
    if (!score) { setMsg('Pick how you feel first.'); return }
    setBusy(true); setMsg('')
    try {
      const mood = MOODS.find((m) => m.score === score)
      await enqueue('sentiments', { score, label: mood.label, note: note.trim() })
      const loc = await readLocation() // a check-in also records where you are
      if (loc.error) setMsg(`Mood saved. Location skipped: ${loc.error}`)
      else { await enqueue('gps', loc); setMsg('Saved: mood + location ✓') }
      setScore(null); setNote('')
    } catch (e) { setMsg('Could not save: ' + (e.message || e)) } finally { setBusy(false) }
  }

  async function saveLocationOnly () {
    setBusy(true); setMsg('')
    const loc = await readLocation()
    if (loc.error) setMsg('Location: ' + loc.error)
    else { await enqueue('gps', loc); setMsg('Location saved ✓') }
    setBusy(false)
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Text style={s.h1}>How are you feeling?</Text>
      <View style={s.card}>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          {MOODS.map((m) => (
            <TouchableOpacity key={m.score} onPress={() => setScore(m.score)} accessibilityLabel={m.label}
              style={{ alignItems: 'center', padding: 8, borderRadius: 12, borderWidth: 2, borderColor: score === m.score ? colors.accent : 'transparent', flex: 1 }}>
              <Text style={{ fontSize: 34 }}>{m.emoji}</Text>
              <Text style={{ fontSize: 11, color: colors.muted }}>{m.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TextInput style={s.input} placeholder="Anything to add? (optional)" value={note} onChangeText={setNote} multiline />
        <TouchableOpacity style={[s.btn, busy && { opacity: 0.5 }]} disabled={busy} onPress={saveMood}>
          <Text style={s.btnText}>{busy ? 'Saving…' : 'Save mood & location'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.btn, s.btnGhost, busy && { opacity: 0.5 }]} disabled={busy} onPress={saveLocationOnly}>
          <Text style={[s.btnText, s.btnGhostText]}>Record location only</Text>
        </TouchableOpacity>
        {!!msg && <Text style={[s.p, { color: msg.includes('✓') ? colors.ok : colors.warn }]}>{msg}</Text>}
      </View>
      <Text style={s.p}>Records are saved on your phone first and uploaded automatically. See the Status tab for progress.</Text>
    </ScrollView>
  )
}
