// Offline-first queue: every record is saved on the phone first, then uploaded.
// Failed uploads stay in the queue and are retried (on app start, every minute, after each new record, or by hand).
// Each record has a uuid (client_id) so a retry can never create a duplicate on the server.
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as FileSystem from 'expo-file-system/legacy'
import { File } from 'expo-file-system' // Blob-compatible file handle: Expo's fetch rejects React Native's {uri,name,type} form parts
import * as Crypto from 'expo-crypto'
import { API_KEY, API_URL } from './config'

const QUEUE_KEY = 'emogo.queue.v1'
const STATS_KEY = 'emogo.stats.v1'
const PARTICIPANT_KEY = 'emogo.participant.v1'
const TIMEOUT_MS = 90000 // a free Render service may need ~60 s to wake up

let flushing = false
// All changes to the stored queue go through one lock and always start from a fresh read.
// (Without this, enqueue() and flush() running at the same time overwrote each other and records were lost.)
let chain = Promise.resolve()
function mutateQueue (fn) {
  const run = chain.then(async () => {
    const q = await readJson(QUEUE_KEY, [])
    const next = fn(q)
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(next))
    return next
  })
  chain = run.catch(() => {})
  return run
}
const listeners = new Set()
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }
const notify = () => listeners.forEach((fn) => { try { fn() } catch {} })

async function readJson (key, fallback) {
  try { const s = await AsyncStorage.getItem(key); return s ? JSON.parse(s) : fallback } catch { return fallback }
}

export async function getParticipant () {
  let p = await AsyncStorage.getItem(PARTICIPANT_KEY)
  if (!p) { p = 'p-' + Crypto.randomUUID().slice(0, 8); await AsyncStorage.setItem(PARTICIPANT_KEY, p) }
  return p
}
export async function setParticipant (p) {
  await AsyncStorage.setItem(PARTICIPANT_KEY, (p || '').trim() || (await getParticipant()))
  notify()
}

export async function getStatus () {
  const queue = await readJson(QUEUE_KEY, [])
  const stats = await readJson(STATS_KEY, { sentiments: 0, gps: 0, vlogs: 0, lastSyncAt: null, lastError: '' })
  const pending = { sentiments: 0, gps: 0, vlogs: 0 }
  queue.forEach((q) => { pending[q.type] += 1 })
  return { pending, stats, queueLength: queue.length }
}

async function bumpStats (patch) {
  const stats = await readJson(STATS_KEY, { sentiments: 0, gps: 0, vlogs: 0, lastSyncAt: null, lastError: '' })
  await AsyncStorage.setItem(STATS_KEY, JSON.stringify({ ...stats, ...patch(stats) }))
}

// type: 'sentiments' | 'gps' | 'vlogs'.  For vlogs pass fileUri (the recorded clip).
export async function enqueue (type, payload, fileUri) {
  const participant = await getParticipant()
  const item = { type, client_id: Crypto.randomUUID(), payload: { ...payload, participant, captured_at: payload.captured_at || new Date().toISOString() } }
  if (type === 'vlogs' && fileUri) {
    // the camera writes into the cache folder, which the OS may clear: keep our own copy until it is uploaded
    const dir = FileSystem.documentDirectory + 'vlogs/'
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {})
    const dest = dir + item.client_id + '.mp4'
    await FileSystem.copyAsync({ from: fileUri, to: dest })
    item.fileUri = dest
  }
  await mutateQueue((q) => [...q, item])
  notify()
  flush() // fire and forget
  return item
}

async function send (item) {
  if (!API_URL) throw new Error('EXPO_PUBLIC_API_URL is not set in this build')
  const headers = API_KEY ? { 'x-api-key': API_KEY } : {}
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS)
  try {
    let res
    if (item.type === 'vlogs') {
      const form = new FormData()
      form.append('client_id', item.client_id)
      form.append('participant', item.payload.participant)
      form.append('captured_at', item.payload.captured_at)
      if (item.payload.duration_s != null) form.append('duration_s', String(item.payload.duration_s))
      form.append('file', new File(item.fileUri), item.client_id + '.mp4')
      res = await fetch(`${API_URL}/api/vlogs`, { method: 'POST', headers, body: form, signal: ctl.signal })
    } else {
      res = await fetch(`${API_URL}/api/${item.type}`, {
        method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: item.client_id, ...item.payload }), signal: ctl.signal
      })
    }
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      const err = new Error(`HTTP ${res.status} ${text.slice(0, 120)}`)
      err.permanent = res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429
      throw err
    }
  } finally { clearTimeout(timer) }
}

export async function flush () {
  if (flushing) return
  flushing = true
  try {
    for (;;) {
      const queue = await readJson(QUEUE_KEY, []) // fresh read: picks up records added while we were uploading
      const item = queue[0]
      if (!item) break
      try {
        await send(item)
      } catch (e) {
        if (e.permanent) {
          // the server will never accept this record (e.g. validation error): drop it so it cannot block the queue
          await mutateQueue((q) => q.filter((x) => x.client_id !== item.client_id))
          await bumpStats(() => ({ lastError: `dropped ${item.type}: ${e.message}` }))
          if (item.fileUri) await FileSystem.deleteAsync(item.fileUri, { idempotent: true }).catch(() => {})
          continue
        }
        await bumpStats(() => ({ lastError: String(e.message || e) }))
        break // network problem: try again later
      }
      await mutateQueue((q) => q.filter((x) => x.client_id !== item.client_id))
      if (item.fileUri) await FileSystem.deleteAsync(item.fileUri, { idempotent: true }).catch(() => {})
      await bumpStats((st) => ({ [item.type]: st[item.type] + 1, lastSyncAt: new Date().toISOString(), lastError: '' }))
      notify()
    }
  } finally { flushing = false; notify() }
}
