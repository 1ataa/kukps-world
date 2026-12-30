import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'

const INITIAL_VOLUME = 0.1

export default function BgmPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const mutedRef = useRef(false)
  const startedRef = useRef(false)
  const [muted, setMuted] = useState(false)

  useEffect(() => {
    const audio = new Audio('/lofi.mp3')
    audio.loop = true
    audio.volume = INITIAL_VOLUME
    audio.preload = 'none'
    audioRef.current = audio

    const tryStart = () => {
      if (startedRef.current || mutedRef.current) return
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
      audio.muted = false
      audio.volume = INITIAL_VOLUME
      audio
        .play()
        .then(() => {
          startedRef.current = true
        })
        .catch(() => {})
    }
  }

  return (
    <button
      type="button"
      onClick={toggleMute}
      title={muted ? 'เปิดเพลงพื้นหลัง Lo-fi' : 'ปิดเสียงเพลงพื้นหลัง'}
      aria-label={muted ? 'เปิดเพลงพื้นหลัง' : 'ปิดเพลงพื้นหลัง'}
      style={{
        width: 36,
        height: 36,
        borderRadius: '50%',
        border: muted
          ? '1px solid rgba(156, 163, 175, 0.5)'
          : '1px solid rgba(16, 185, 129, 0.45)',
        background: muted
          ? 'rgba(255, 255, 255, 0.78)'
          : 'rgba(255, 255, 255, 0.88)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        color: muted ? '#6b7280' : '#047857',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        boxShadow: '0 6px 20px rgba(74, 110, 128, 0.14)',
        flexShrink: 0,
      }}
    >
      {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
    </button>
  )
}
