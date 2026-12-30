import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'

const STORAGE_KEY = 'kukps_bgm_volume'
const DEFAULT_VOLUME = 0.15

function readSavedVolume(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === null) return DEFAULT_VOLUME
    const parsed = Number(raw)
    if (!Number.isFinite(parsed)) return DEFAULT_VOLUME
    return Math.min(1, Math.max(0, parsed))
  } catch {
    return DEFAULT_VOLUME
  }
}

export default function BgmPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const initialVol = useRef<number>(readSavedVolume())
  const mutedRef = useRef<boolean>(initialVol.current === 0)
  const startedRef = useRef(false)
  const lastNonZeroRef = useRef<number>(initialVol.current > 0 ? initialVol.current : DEFAULT_VOLUME)

  const [volume, setVolume] = useState<number>(initialVol.current)
  const [muted, setMuted] = useState<boolean>(initialVol.current === 0)

  useEffect(() => {
    const audio = new Audio('/lofi.mp3')
    audio.loop = true
    audio.volume = initialVol.current
    audio.muted = mutedRef.current
    audio.preload = 'none'
    audioRef.current = audio

    const tryStart = () => {
      if (startedRef.current || mutedRef.current || audio.volume <= 0) return
      audio
        .play()
        .then(() => {
          startedRef.current = true
        })
        .catch(() => {
          // Autoplay blocked until a valid user gesture
        })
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

  const saveVolume = (v: number) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(v))
    } catch {
      // Ignore storage errors
    }
  }

  const toggleMute = () => {
    const audio = audioRef.current
    const nextMuted = !muted
    mutedRef.current = nextMuted
    setMuted(nextMuted)
    if (!audio) return

    if (nextMuted) {
      audio.muted = true
      audio.pause()
    } else {
      const restoreVol = volume > 0 ? volume : lastNonZeroRef.current
      setVolume(restoreVol)
      audio.volume = restoreVol
      audio.muted = false
      saveVolume(restoreVol)
      audio
        .play()
        .then(() => {
          startedRef.current = true
        })
        .catch(() => {})
    }
  }

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVol = Math.min(1, Math.max(0, Number(e.target.value) / 100))
    setVolume(nextVol)
    saveVolume(nextVol)
    if (nextVol > 0) {
      lastNonZeroRef.current = nextVol
    }

    const audio = audioRef.current
    if (!audio) return
    audio.volume = nextVol

    if (nextVol === 0) {
      mutedRef.current = true
      setMuted(true)
      audio.muted = true
      audio.pause()
    } else {
      mutedRef.current = false
      setMuted(false)
      audio.muted = false
      audio
        .play()
        .then(() => {
          startedRef.current = true
        })
        .catch(() => {})
    }
  }

  const displayPercent = muted ? 0 : Math.round(volume * 100)

  return (
    <div
      className="bgm-control"
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        height: 36,
        padding: '0 10px 0 4px',
        borderRadius: 999,
        border: muted
          ? '1px solid rgba(156, 163, 175, 0.5)'
          : '1px solid rgba(16, 185, 129, 0.45)',
        background: muted
          ? 'rgba(255, 255, 255, 0.78)'
          : 'rgba(255, 255, 255, 0.88)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        boxShadow: '0 6px 20px rgba(74, 110, 128, 0.14)',
        flexShrink: 0,
      }}
    >
      <button
        type="button"
        onClick={toggleMute}
        title={muted ? 'เปิดเพลงพื้นหลัง Lo-fi' : 'ปิดเสียงเพลงพื้นหลัง'}
        aria-label={muted ? 'เปิดเพลงพื้นหลัง' : 'ปิดเสียงเพลงพื้นหลัง'}
        style={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          border: 'none',
          background: 'transparent',
          color: muted ? '#6b7280' : '#047857',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          padding: 0,
          flexShrink: 0,
        }}
      >
        {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>
      <input
        type="range"
        min={0}
        max={100}
        value={displayPercent}
        onChange={handleVolumeChange}
        aria-label="ระดับเสียงเพลงพื้นหลัง"
        title={`ระดับเสียง ${displayPercent}%`}
        style={{
          width: 64,
          height: 4,
          accentColor: '#059669',
          cursor: 'pointer',
          touchAction: 'pan-x',
          margin: 0,
        }}
      />
    </div>
  )
}
