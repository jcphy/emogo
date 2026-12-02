import { useEffect, useRef, useState } from 'react'
import { Animated, Pressable, ScrollView, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Text } from '../../components/Text'
import { enqueue } from '../../lib/sync'
import { readLocation } from '../../lib/capture'
import { MOOD_COLORS, useUI } from '../../lib/ui'

const VALENCE_LABELS = ['Very negative', 'Negative', 'Neutral', 'Positive', 'Very positive']

// Four 1-5 questions. "valence" is the overall mood and is also stored as `score`.
const QUESTIONS = [
  { key: 'valence', q: 'How positive or negative do you feel right now?', lo: 'Very negative', hi: 'Very positive', colored: true },
  { key: 'enjoyment', q: 'How much are you enjoying what you are doing?', lo: 'Not at all', hi: 'Very much' },
  { key: 'life_satisfaction', q: 'How satisfied are you with your life these days?', lo: 'Not at all', hi: 'Completely' },
  { key: 'worthwhile', q: 'How worthwhile is what you are doing right now?', lo: 'Not at all', hi: 'Completely' }
]

function greeting () {
  const h = new Date().getHours()
  return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function Disc ({ n, colored, selected, onPress, c, label }) {
  const k = useRef(new Animated.Value(selected ? 1 : 0)).current
  useEffect(() => { Animated.spring(k, { toValue: selected ? 1 : 0, useNativeDriver: true, friction: 6, tension: 140 }).start() }, [selected, k])
  const scale = k.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] })
  const fill = colored ? MOOD_COLORS[n - 1] : (selected ? c.ink : 'transparent')
  const textColor = colored ? (n === 3 ? '#2B2521' : '#fff') : (selected ? c.onInk : c.text)
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }}
      hitSlop={4} style={{ flex: 1, alignItems: 'center', height: 56, justifyContent: 'center' }}>
      <Animated.View style={{
        width: 46, height: 46, borderRadius: 23, backgroundColor: fill, alignItems: 'center', justifyContent: 'center', transform: [{ scale }],
        borderWidth: colored ? 3 : 1.5, borderColor: selected ? c.text : (colored ? 'transparent' : c.hair)
      }}>
        <Text style={{ color: textColor, fontSize: 17, fontWeight: '700' }}>{n}</Text>
      </Animated.View>
    </Pressable>
  )
}

function Scale ({ item, value, onChange, c, s }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={s.h2}>{item.q}</Text>
      <View style={{ flexDirection: 'row' }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Disc key={n} n={n} c={c} colored={item.colored} selected={value === n} label={`${n} of 5`} onPress={() => onChange(n)} />
        ))}
      </View>
      <View style={s.row}>
        <Text style={s.p}>{item.lo}</Text>
        <Text style={s.p}>{item.hi}</Text>
      </View>
    </View>
  )
}

export default function CheckIn () {
  const { c, s } = useUI()
  const insets = useSafeAreaInsets()
  const [ans, setAns] = useState({})
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null) // { text, ok }
  const answered = QUESTIONS.filter((q) => ans[q.key]).length
  const complete = answered === QUESTIONS.length

  async function saveMood () {
    if (!complete) { setMsg({ text: `Please answer all four questions (${answered} of 4 so far).`, ok: false }); return }
    setBusy(true); setMsg(null)
    try {
      await enqueue('sentiments', {
        score: ans.valence, valence: ans.valence, enjoyment: ans.enjoyment, life_satisfaction: ans.life_satisfaction, worthwhile: ans.worthwhile,
        label: VALENCE_LABELS[ans.valence - 1], note: note.trim()
      })
      const loc = await readLocation() // a check-in also records where you are
      if (loc.error) setMsg({ text: `Check-in saved. Location skipped: ${loc.error}`, ok: false })
      else { await enqueue('gps', loc); setMsg({ text: 'Saved: check-in and location.', ok: true }) }
      setAns({}); setNote('')
    } catch (e) { setMsg({ text: 'Could not save: ' + (e.message || e), ok: false }) } finally { setBusy(false) }
  }

  async function saveLocationOnly () {
    setBusy(true); setMsg(null)
    const loc = await readLocation()
    if (loc.error) setMsg({ text: 'Location: ' + loc.error, ok: false })
    else { await enqueue('gps', loc); setMsg({ text: 'Location saved.', ok: true }) }
    setBusy(false)
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, { paddingTop: insets.top + 28 }]} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 6 }}>
        <Text style={s.p}>{greeting()}</Text>
        <Text style={s.title}>How are you doing right now?</Text>
      </View>

      {QUESTIONS.map((item) => (
        <Scale key={item.key} item={item} c={c} s={s} value={ans[item.key]} onChange={(n) => { setAns((a) => ({ ...a, [item.key]: n })); setMsg(null) }} />
      ))}

      <TextInput style={[s.input, { minHeight: 88, textAlignVertical: 'top' }]} placeholder="Anything to add? (optional)" placeholderTextColor={c.muted}
        value={note} onChangeText={setNote} multiline />

      <View style={{ gap: 12 }}>
        <Pressable style={({ pressed }) => [s.btn, (busy || !complete) && { opacity: 0.45 }, pressed && { opacity: 0.8 }]} disabled={busy} onPress={saveMood}>
          <Text style={s.btnText}>{busy ? 'Saving…' : 'Save check-in and location'}</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [s.btn, s.btnGhost, busy && { opacity: 0.45 }, pressed && { opacity: 0.7 }]} disabled={busy} onPress={saveLocationOnly}>
          <Text style={[s.btnText, s.btnGhostText]}>Record location only</Text>
        </Pressable>
        {!!msg && <Text accessibilityLiveRegion="polite" style={[s.body, { color: msg.ok ? c.ok : c.warn, textAlign: 'center' }]}>{msg.text}</Text>}
      </View>

      <Text style={[s.p, { textAlign: 'center' }]}>Entries are kept on your phone first and uploaded on their own. Progress is on the Sync tab.</Text>
    </ScrollView>
  )
}
