import { useMemo } from 'react'
import { Platform, StyleSheet, useColorScheme } from 'react-native'

// EmoGo look: warm paper in daylight, warm charcoal at night. One ink-coloured primary action,
// one terracotta accent (record / alert), and a five-step mood ramp from dusk blue to sunrise.
const light = {
  bg: '#F3EEE5', card: '#FBF8F2', text: '#2B2521', muted: '#7B7066', hair: '#E3DACC',
  ink: '#2B2521', onInk: '#F8F3EA', accent: '#C2532B', ok: '#3E7A57', warn: '#B4561E', field: '#EFE8DB'
}
const dark = {
  bg: '#171412', card: '#211D1A', text: '#F2ECE2', muted: '#A59A8C', hair: '#352F2A',
  ink: '#F2ECE2', onInk: '#1B1714', accent: '#E0724A', ok: '#7FB894', warn: '#E0A15E', field: '#2A2521'
}

export const MOOD_COLORS = ['#5F6E9C', '#8F9DB8', '#CDBFA3', '#E5A64F', '#E06B3A']
// Arial everywhere (Android has no Arial, so it falls back to its default sans, Roboto)
export const font = Platform.select({ ios: 'Arial', android: 'sans-serif', default: 'Arial' })

export function makeStyles (c) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.bg },
    content: { paddingHorizontal: 22, paddingBottom: 48, gap: 22 },
    title: { fontFamily: font, fontWeight: '700', fontSize: 30, lineHeight: 36, color: c.text, letterSpacing: -0.4 },
    h2: { fontFamily: font, fontWeight: '700', fontSize: 18, lineHeight: 24, color: c.text },
    body: { fontSize: 16, lineHeight: 23, color: c.text },
    p: { fontSize: 14, lineHeight: 20, color: c.muted },
    group: { backgroundColor: c.card, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: c.hair, paddingHorizontal: 18, paddingVertical: 16, gap: 14 },
    rule: { height: StyleSheet.hairlineWidth, backgroundColor: c.hair },
    btn: { backgroundColor: c.ink, minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
    btnText: { color: c.onInk, fontSize: 16, fontWeight: '600', letterSpacing: 0.1 },
    btnGhost: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: c.ink },
    btnGhostText: { color: c.text },
    input: { fontFamily: font, minHeight: 52, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: c.text, backgroundColor: c.field },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }
  })
}

export function useUI () {
  const dk = useColorScheme() === 'dark'
  return useMemo(() => ({ c: dk ? dark : light, s: makeStyles(dk ? dark : light), dark: dk }), [dk])
}
