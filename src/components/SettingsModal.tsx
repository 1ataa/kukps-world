import { useEffect, useRef, useState } from 'react'
import { Camera, Moon, Settings, Sun, Sunset, Users, Volume2, VolumeX, X } from 'lucide-react'
import {
  setMusicVolume,
  setPhotoMode,
  setSettingsOpen,
  setTimeOfDay,
  setVoiceVolume,
  toggleMusicMuted,
  toggleVoiceMuted,
  useAppSettings,
  type TimeOfDay,
} from '../hooks/useAppSettings'
import {
  MAX_BIO_LENGTH,
  loadLocalBio,
  setLocalBio,
} from '../hooks/usePlayerSync'

const TIME_OPTIONS: Array<{ id: TimeOfDay; label: string; icon: typeof Sun }> = [
  { id: 'day', label: 'กลางวัน', icon: Sun },
  { id: 'sunset', label: 'ยามเย็น', icon: Sunset },
  { id: 'night', label: 'กลางคืน', icon: Moon },
]

interface WebAudioChain {
  ctx: AudioContext
  source: MediaElementAudioSourceNode
  gain: GainNode
}

// Guard so createMediaElementSource is called at most once per HTMLAudioElement
const audioChainMap = new WeakMap<HTMLAudioElement, WebAudioChain>()

function calcPerceptualGain(volume: number, muted: boolean): number {
  if (muted || volume <= 0) return 0
  return Math.pow(Math.min(1, Math.max(0, volume)), 1.5) * 0.5
}

/**
 * Headless Lo-fi audio controller using Web Audio API GainNode streaming
 * so iOS/iPadOS Safari respects volume sliders (HTMLMediaElement.volume is read-only on iOS).
 */
export function BgmAudioController() {
  const settings = useAppSettings()
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const startedRef = useRef(false)
  const mutedRef = useRef(settings.musicMuted)
  const volRef = useRef(settings.musicVolume)

  mutedRef.current = settings.musicMuted
  volRef.current = settings.musicVolume

  const ensureWebAudio = (audio: HTMLAudioElement): WebAudioChain | null => {
    const existing = audioChainMap.get(audio)
    if (existing) return existing
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return null
      const ctx = new AudioCtx()
      const source = ctx.createMediaElementSource(audio)
      const gain = ctx.createGain()
      gain.gain.value = calcPerceptualGain(volRef.current, mutedRef.current)
      source.connect(gain)
      gain.connect(ctx.destination)
      const chain: WebAudioChain = { ctx, source, gain }
      audioChainMap.set(audio, chain)
      return chain
    } catch {
      return null
    }
  }

  const applyVolume = (audio: HTMLAudioElement, volume: number, muted: boolean, immediate = false) => {
    const targetGain = calcPerceptualGain(volume, muted)
    const chain = audioChainMap.get(audio)
    if (chain) {
      audio.volume = 1
      audio.muted = muted || volume <= 0
      if (immediate) {
        chain.gain.gain.value = targetGain
      } else {
        chain.gain.gain.setTargetAtTime(targetGain, chain.ctx.currentTime, 0.03)
      }
    } else {
      // Fallback when Web Audio API is unavailable
      audio.volume = targetGain
      audio.muted = muted || volume <= 0
    }
  }

  useEffect(() => {
    const audio = new Audio('/lofi.mp3')
    audio.loop = true
    audio.preload = 'none'
    audio.crossOrigin = 'anonymous'
    audio.volume = 1
    audio.muted = mutedRef.current || volRef.current <= 0
    audioRef.current = audio

    const resumeAndPlay = () => {
      const chain = ensureWebAudio(audio)
      if (chain) {
        applyVolume(audio, volRef.current, mutedRef.current, true)
        const state = chain.ctx.state as string
        if (state === 'suspended' || state === 'interrupted') {
          chain.ctx.resume().catch(() => {})
        }
      } else {
        applyVolume(audio, volRef.current, mutedRef.current, true)
      }

      if (mutedRef.current || volRef.current <= 0) return
      if (!startedRef.current || audio.paused) {
        audio
          .play()
          .then(() => {
            startedRef.current = true
          })
          .catch(() => {})
      }
    }

    const onVisibility = () => {
      if (document.hidden) return
      const chain = audioChainMap.get(audio)
      if (chain) {
        const state = chain.ctx.state as string
        if (state === 'suspended' || state === 'interrupted') {
          chain.ctx.resume().catch(() => {})
        }
      }
    }

    window.addEventListener('pointerdown', resumeAndPlay, { passive: true })
    window.addEventListener('touchstart', resumeAndPlay, { passive: true })
    window.addEventListener('click', resumeAndPlay, { passive: true })
    window.addEventListener('keydown', resumeAndPlay)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      window.removeEventListener('pointerdown', resumeAndPlay)
      window.removeEventListener('touchstart', resumeAndPlay)
      window.removeEventListener('click', resumeAndPlay)
      window.removeEventListener('keydown', resumeAndPlay)
      document.removeEventListener('visibilitychange', onVisibility)
      audio.pause()
      audio.src = ''
      audioRef.current = null
    }
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const chain = audioChainMap.get(audio)
    if (chain) {
      const state = chain.ctx.state as string
      if ((state === 'suspended' || state === 'interrupted') && !settings.musicMuted && settings.musicVolume > 0) {
        chain.ctx.resume().catch(() => {})
      }
    }
    applyVolume(audio, settings.musicVolume, settings.musicMuted, false)
    if (settings.musicMuted || settings.musicVolume <= 0) {
      audio.pause()
    } else if (startedRef.current || audio.paused) {
      audio
        .play()
        .then(() => {
          startedRef.current = true
        })
        .catch(() => {})
    }
  }, [settings.musicMuted, settings.musicVolume])

  return null
}

export function PhotoModeButton() {
  const { isPhotoMode } = useAppSettings()

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && isPhotoMode) {
        setPhotoMode(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isPhotoMode])

  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        setPhotoMode(!isPhotoMode)
      }}
      title={isPhotoMode ? 'ออกจากโหมดถ่ายรูป (Esc)' : 'โหมดถ่ายรูป (ซ่อน UI)'}
      aria-label={isPhotoMode ? 'ออกจากโหมดถ่ายรูป' : 'โหมดถ่ายรูป'}
      className={`hud-icon-btn${isPhotoMode ? ' active' : ''}`}
    >
      <Camera size={15} />
    </button>
  )
}

export function SettingsButtonAndPopover() {
  const s = useAppSettings()
  const [bioDraft, setBioDraft] = useState<string>(() => loadLocalBio())

  const musicPct = s.musicMuted ? 0 : Math.round(s.musicVolume * 100)
  const voicePct = s.voiceMuted ? 0 : Math.round(s.voiceVolume * 100)

  return (
    <div style={{ position: 'relative' }} onPointerDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setSettingsOpen(!s.settingsOpen)
        }}
        title="ตั้งค่า"
        aria-label="ตั้งค่า"
        className={`hud-icon-btn${s.settingsOpen ? ' active' : ''}`}
      >
        <Settings size={15} />
      </button>

      {s.settingsOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: 44,
            right: 0,
            zIndex: 280,
            width: 'min(264px, calc(100vw - 24px))',
            padding: 14,
            borderRadius: 16,
            background: 'rgba(255, 252, 248, 0.96)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.18)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            color: '#1f2937',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 13.5, fontWeight: 800, color: '#065f46' }}>ตั้งค่า</span>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              aria-label="ปิดตั้งค่า"
              style={{
                width: 24,
                height: 24,
                borderRadius: '50%',
                border: 'none',
                background: 'rgba(0,0,0,0.07)',
                color: '#374151',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={13} />
            </button>
          </div>

          {/* Time of Day */}
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#374151', marginBottom: 6 }}>
              ช่วงเวลา
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 4,
                padding: 3,
                borderRadius: 11,
                background: 'rgba(16, 185, 129, 0.09)',
              }}
            >
              {TIME_OPTIONS.map((opt) => {
                const active = s.timeOfDay === opt.id
                const Icon = opt.icon
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTimeOfDay(opt.id)}
                    style={{
                      padding: '6px 4px',
                      borderRadius: 8,
                      border: 'none',
                      background: active ? '#059669' : 'transparent',
                      color: active ? '#ffffff' : '#374151',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                    }}
                  >
                    <Icon size={12} />
                    <span>{opt.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Music Volume */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 5,
              }}
            >
              <span style={{ fontSize: 11.5, fontWeight: 700, color: '#374151' }}>
                เสียงเพลงคลอ
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#059669' }}>{musicPct}%</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                onClick={toggleMusicMuted}
                aria-label={s.musicMuted ? 'เปิดเสียงเพลง' : 'ปิดเสียงเพลง'}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 9,
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  background: s.musicMuted ? '#f3f4f6' : '#ecfdf5',
                  color: s.musicMuted ? '#6b7280' : '#047857',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                {s.musicMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={musicPct}
                onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
                aria-label="เสียงเพลงคลอ"
                style={{ flex: 1, accentColor: '#059669', cursor: 'pointer', touchAction: 'pan-x' }}
              />
            </div>
          </div>

          {/* Players / Voice Volume */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 5,
              }}
            >
              <span style={{ fontSize: 11.5, fontWeight: 700, color: '#374151' }}>
                เสียงผู้เล่น (Voice)
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#0284c7' }}>{voicePct}%</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                onClick={toggleVoiceMuted}
                aria-label={s.voiceMuted ? 'เปิดเสียงผู้เล่น' : 'ปิดเสียงผู้เล่น'}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 9,
                  border: '1px solid rgba(2, 132, 199, 0.35)',
                  background: s.voiceMuted ? '#f3f4f6' : '#e0f2fe',
                  color: s.voiceMuted ? '#6b7280' : '#0369a1',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                {s.voiceMuted ? <VolumeX size={15} /> : <Users size={15} />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={voicePct}
                onChange={(e) => setVoiceVolume(Number(e.target.value) / 100)}
                aria-label="เสียงผู้เล่น"
                style={{ flex: 1, accentColor: '#0284c7', cursor: 'pointer', touchAction: 'pan-x' }}
              />
            </div>
          </div>

          {/* Bio Editor */}
          <div style={{ borderTop: '1px solid rgba(15, 23, 42, 0.08)', paddingTop: 10 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 5,
              }}
            >
              <span style={{ fontSize: 11.5, fontWeight: 700, color: '#374151' }}>
                แนะนำตัว (Bio)
              </span>
              <span style={{ fontSize: 10.5, color: '#6b7280' }}>
                {bioDraft.length}/{MAX_BIO_LENGTH}
              </span>
            </div>
            <input
              type="text"
              value={bioDraft}
              maxLength={MAX_BIO_LENGTH}
              placeholder="เขียนแนะนำตัวสั้นๆ..."
              aria-label="แนะนำตัว (Bio)"
              className="text-base"
              onKeyDown={(e) => e.stopPropagation()}
              onKeyUp={(e) => e.stopPropagation()}
              onChange={(e) => {
                const v = e.target.value.slice(0, MAX_BIO_LENGTH)
                setBioDraft(v)
                setLocalBio(v)
              }}
              style={{
                width: '100%',
                padding: '6px 10px',
                borderRadius: 10,
                border: '1px solid rgba(16, 185, 129, 0.35)',
                background: '#ffffff',
                color: '#1f2937',
                fontSize: 16,
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
