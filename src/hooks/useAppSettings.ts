import { useEffect, useState } from 'react'

export type TimeOfDay = 'day' | 'sunset' | 'night'

const TIME_KEY = 'kukps_time_of_day'
const MUSIC_VOL_KEY = 'kukps_bgm_volume' // backward-compatible with existing BgmPlayer
const VOICE_VOL_KEY = 'kukps_voice_volume'
const VOICE_MUTE_KEY = 'kukps_voice_muted'

const DEFAULT_MUSIC_VOL = 0.15
const DEFAULT_VOICE_VOL = 1.0

function readTimeOfDay(): TimeOfDay {
  try {
    const raw = window.localStorage.getItem(TIME_KEY)
    if (raw === 'day' || raw === 'sunset' || raw === 'night') return raw
  } catch {
    // Ignore storage errors
  }
  return 'day'
}

function readClampedNumber(key: string, fallback: number): number {
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) return fallback
    const n = Number(raw)
    if (!Number.isFinite(n)) return fallback
    return Math.min(1, Math.max(0, n))
  } catch {
    return fallback
  }
}

function readBool(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) return fallback
    return raw === 'true'
  } catch {
    return fallback
  }
}

function writeKey(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore storage errors
  }
}

const initialMusicVol = readClampedNumber(MUSIC_VOL_KEY, DEFAULT_MUSIC_VOL)

export interface AppSettings {
  timeOfDay: TimeOfDay
  musicVolume: number
  musicMuted: boolean
  voiceVolume: number
  voiceMuted: boolean
  isPhotoMode: boolean
  settingsOpen: boolean
}

export const appSettings: AppSettings = {
  timeOfDay: readTimeOfDay(),
  musicVolume: initialMusicVol,
  musicMuted: initialMusicVol === 0,
  voiceVolume: readClampedNumber(VOICE_VOL_KEY, DEFAULT_VOICE_VOL),
  voiceMuted: readBool(VOICE_MUTE_KEY, false),
  isPhotoMode: false,
  settingsOpen: false,
}

type Listener = () => void
const listeners = new Set<Listener>()

function notify() {
  listeners.forEach((fn) => fn())
}

export function subscribeAppSettings(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useAppSettings(): AppSettings {
  const [, setTick] = useState(0)
  useEffect(() => {
    return subscribeAppSettings(() => setTick((t) => t + 1))
  }, [])
  return appSettings
}

export function getEffectiveVoiceVolume(): number {
  return appSettings.voiceMuted ? 0 : appSettings.voiceVolume
}

export function setTimeOfDay(time: TimeOfDay) {
  if (appSettings.timeOfDay === time) return
  appSettings.timeOfDay = time
  writeKey(TIME_KEY, time)
  notify()
}

export function setMusicVolume(volume: number) {
  const clamped = Math.min(1, Math.max(0, volume))
  appSettings.musicVolume = clamped
  appSettings.musicMuted = clamped === 0
  writeKey(MUSIC_VOL_KEY, String(clamped))
  notify()
}

export function toggleMusicMuted() {
  appSettings.musicMuted = !appSettings.musicMuted
  if (!appSettings.musicMuted && appSettings.musicVolume === 0) {
    appSettings.musicVolume = DEFAULT_MUSIC_VOL
    writeKey(MUSIC_VOL_KEY, String(DEFAULT_MUSIC_VOL))
  }
  notify()
}

export function setVoiceVolume(volume: number) {
  const clamped = Math.min(1, Math.max(0, volume))
  appSettings.voiceVolume = clamped
  appSettings.voiceMuted = clamped === 0
  writeKey(VOICE_VOL_KEY, String(clamped))
  writeKey(VOICE_MUTE_KEY, clamped === 0 ? 'true' : 'false')
  notify()
}

export function toggleVoiceMuted() {
  const next = !appSettings.voiceMuted
  appSettings.voiceMuted = next
  if (!next && appSettings.voiceVolume === 0) {
    appSettings.voiceVolume = DEFAULT_VOICE_VOL
    writeKey(VOICE_VOL_KEY, String(DEFAULT_VOICE_VOL))
  }
  writeKey(VOICE_MUTE_KEY, next ? 'true' : 'false')
  notify()
}

export function setPhotoMode(active: boolean) {
  if (appSettings.isPhotoMode === active) return
  appSettings.isPhotoMode = active
  if (active) appSettings.settingsOpen = false
  notify()
}

export function setSettingsOpen(open: boolean) {
  if (appSettings.settingsOpen === open) return
  appSettings.settingsOpen = open
  notify()
}
