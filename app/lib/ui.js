import { StyleSheet } from 'react-native'

export const colors = { bg: '#f6f7fb', card: '#ffffff', text: '#1b1f2a', muted: '#6b7385', accent: '#4f46e5', ok: '#0a7d2c', warn: '#b45309', border: '#e2e5ee' }

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 10 },
  h1: { fontSize: 24, fontWeight: '700', color: colors.text },
  h2: { fontSize: 16, fontWeight: '600', color: colors.text },
  p: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  btn: { backgroundColor: colors.accent, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.accent },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  btnGhostText: { color: colors.accent },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, fontSize: 16, color: colors.text, backgroundColor: '#fff' },
  row: { flexDirection: 'row', gap: 8 }
})
