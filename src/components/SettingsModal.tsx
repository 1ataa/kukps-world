import { useEffect, useRef } from 'react'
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

const TIME_OPTIONS: Array<{ id: TimeOfDay; label: string; icon: typeof Sun }> = [
  { id: 'day', label: 'กลางวัน', icon: Sun },
  { id: 'sunset', label: 'ยามเย็น', icon: Sunset },
  { id: 'night', label: 'กลางคืน', icon: Moon },
]

/**
 * Headless Lo-fi audio controller wired to appSettings (preserves localStorage kukps_bgm_volume).
 */
export function BgmAudioController() {
  const settings = useAppSettings()
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const startedRef = useRef(false)
  const mutedRef = useRef(settings.musicMuted)
  const volRef = useRef(settings.musicVolume)

  mutedRef.current = settings.musicMuted
  volRef.current = settings.musicVolume

  useEffect(() => {
    const audio = new Audio('/lofi.mp3')
    audio.loop = true
    audio.preload = 'none'
    audio.volume = volRef.current
    audio.muted = mutedRef.current
    audioRef.current = audio

    const tryStart = () => {
      if (startedRef.current || mutedRef.current || volRef.current <= 0) return
      audio
        .play()
        .then(() => {
          startedRef.current = true
        })
        .catch(() => {})
    }

    window.addEventListener('pointerdown', tryStart, { passive: true })
    window.addEventListener('keydown', tryStart)

    return () => {
      window.removeEventListener('pointerdown', tryStart)
      window.removeEventListener('keydown', tryStart)
      audio.pause()
      audio.src = ''
      audioRef.current = null
    }
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = settings.musicVolume
    audio.muted = settings.musicMuted
    if (settings.musicMuted || settings.musicVolume <= 0) {
      audio.pause()
    } else {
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
      style={{
        width: 36,
        height: 36,
        borderRadius: '50%',
        border: isPhotoMode
          ? '1.5px solid rgba(255, 255, 255, 0.85)'
          : '1px solid rgba(16, 185, 129, 0.45)',
        background: isPhotoMode
          ? 'rgba(15, 23, 42, 0.45)'
          : 'rgba(255, 255, 255, 0.88)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        color: isPhotoMode ? '#ffffff' : '#047857',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        boxShadow: '0 6px 20px rgba(74, 110, 128, 0.14)',
        flexShrink: 0,
      }}
    >
      <Camera size={16} />
    </button>
  )
}

export function SettingsButtonAndPopover() {
  const s = useAppSettings()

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
        style={{
          width: 36,
          height: 36,
          borderRadius: '50%',
          border: s.settingsOpen
            ? '1.5px solid #059669'
            : '1px solid rgba(16, 185, 129, 0.45)',
          background: s.settingsOpen
            ? 'rgba(236, 253, 245, 0.96)'
            : 'rgba(255, 255, 255, 0.88)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          color: '#047857',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          boxShadow: '0 6px 20px rgba(74, 110, 128, 0.14)',
          flexShrink: 0,
        }}
      >
        <Settings size={16} />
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
        </div>
      )}
    </div>
  )
}
