import { memo, useCallback, useEffect, useRef, useState } from 'react'
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useLocalParticipant,
  useMaybeRoomContext,
} from '@livekit/components-react'
import { Mic, MicOff, RefreshCw } from 'lucide-react'
import { PlayerSyncBridge, setLocalName } from '../hooks/usePlayerSync'

const ROOM_NAME = 'kukps-main'
const LIVEKIT_URL = import.meta.env.VITE_LIVEKIT_URL?.trim() ?? ''
const TOKEN_URL = import.meta.env.VITE_LIVEKIT_TOKEN_URL?.trim() ?? ''
const NAME_STORAGE_KEY = 'kukps-player-name'
const ROOM_OPTIONS = {
  // Use LiveKit's native Web Audio GainNode mixer so setVolume() works on iOS/iPadOS Safari too
  webAudioMix: true,
  audioCaptureDefaults: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
}

function getInitialName(): string {
  try {
    const saved = window.localStorage.getItem(NAME_STORAGE_KEY)?.trim()
    if (saved) return saved
  } catch {
    // Ignore storage errors
  }
  return `player-${Math.random().toString(36).slice(2, 6)}`
}

/**
 * Unlocks browser autoplay audio playback on the very first user gesture
 * (walk, tap, click, or key press) without requiring the user to turn on their mic.
 */
function AudioUnlockBridge() {
  const room = useMaybeRoomContext()

  useEffect(() => {
    if (!room) return
    const unlock = () => {
      room.startAudio().catch(() => {})
    }
    const onVisibility = () => {
      if (!document.hidden) {
        room.startAudio().catch(() => {})
      }
    }
    unlock()
    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('touchstart', unlock, { passive: true })
    window.addEventListener('click', unlock, { passive: true })
    window.addEventListener('keydown', unlock, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('touchstart', unlock)
      window.removeEventListener('click', unlock)
      window.removeEventListener('keydown', unlock)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [room])

  return null
}

function MicToggleButton() {
  const { localParticipant, isMicrophoneEnabled } = useLocalParticipant()
  const [busy, setBusy] = useState(false)

  const toggleMic = async () => {
    if (busy) return
    setBusy(true)
    try {
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void toggleMic()}
      disabled={busy}
      aria-label={isMicrophoneEnabled ? 'ปิดไมโครโฟน' : 'เปิดไมโครโฟน'}
      title={isMicrophoneEnabled ? 'ไมค์เปิดอยู่ (คลิกเพื่อปิด)' : 'ไมค์ปิดอยู่ (คลิกเพื่อเปิด)'}
      style={{
        width: 40,
        height: 40,
        borderRadius: '50%',
        border: `2px solid ${isMicrophoneEnabled ? '#22c55e' : 'rgba(255, 255, 255, 0.9)'}`,
        background: isMicrophoneEnabled ? 'rgba(240, 253, 244, 0.94)' : 'rgba(255, 251, 245, 0.88)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        color: isMicrophoneEnabled ? '#15803d' : '#526056',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: busy ? 'wait' : 'pointer',
        boxShadow: isMicrophoneEnabled
          ? '0 0 0 3px rgba(34, 197, 94, 0.25), 0 4px 14px rgba(34, 197, 94, 0.28)'
          : '0 6px 20px rgba(74, 110, 128, 0.14)',
        transition: 'all 140ms ease',
      }}
    >
      {isMicrophoneEnabled ? <Mic size={18} /> : <MicOff size={18} />}
    </button>
  )
}

function VoiceChat() {
  const [displayName, setDisplayName] = useState<string>(() => getInitialName())
  const [token, setToken] = useState('')
  const [connected, setConnected] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const identityRef = useRef<string>(displayName)

  const connectRoom = useCallback(async () => {
    setError(null)
    if (!LIVEKIT_URL || !TOKEN_URL) {
      setError('ไม่พบค่า LiveKit ใน .env')
      return
    }

    const identity = identityRef.current.trim() || getInitialName()
    setLocalName(identity)
    setConnecting(true)
    try {
      const res = await fetch(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room: ROOM_NAME, identity }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        token?: string
        error?: string
        message?: string
      }
      if (!res.ok || !data.token) {
        throw new Error(data.error || data.message || `เชื่อมต่อห้องไม่สำเร็จ (${res.status})`)
      }
      setToken(data.token)
      setConnected(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เชื่อมต่อห้องไม่สำเร็จ')
    } finally {
      setConnecting(false)
    }
  }, [])

  // Auto-connect immediately so everyone sees & hears each other right on load
  useEffect(() => {
    setLocalName(identityRef.current)
    void connectRoom()
  }, [connectRoom])

  const handleNameChange = (value: string) => {
    setDisplayName(value)
    setLocalName(value)
    try {
      window.localStorage.setItem(NAME_STORAGE_KEY, value.trim())
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <div className="voice-hud">
      {error && (
        <div
          style={{
            padding: '4px 10px',
            borderRadius: 10,
            background: 'rgba(254, 242, 242, 0.94)',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            fontSize: 11,
            maxWidth: 220,
            boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
          }}
        >
          {error}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <input
          type="text"
          value={displayName}
          onChange={(e) => handleNameChange(e.target.value)}
          placeholder="ชื่อเล่น"
          aria-label="ชื่อเล่น"
          style={{
            width: 'clamp(92px, 24vw, 128px)',
            height: 36,
            padding: '0 12px',
            borderRadius: 999,
            border: '1px solid rgba(255, 255, 255, 0.9)',
            background: 'rgba(255, 251, 245, 0.88)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            color: '#3f4d44',
            fontSize: 12,
            outline: 'none',
            boxShadow: '0 6px 20px rgba(74, 110, 128, 0.14)',
          }}
        />

        {connected && token && LIVEKIT_URL ? (
          <LiveKitRoom
            serverUrl={LIVEKIT_URL}
            token={token}
            connect={connected}
            audio={false}
            video={false}
            options={ROOM_OPTIONS}
            onDisconnected={() => {
              setConnected(false)
              setToken('')
            }}
            onError={(err) => {
              setError(err.message || 'เชื่อมต่อ LiveKit ไม่สำเร็จ')
              setConnected(false)
              setToken('')
            }}
            style={{ display: 'contents' }}
          >
            <RoomAudioRenderer />
            <AudioUnlockBridge />
            <PlayerSyncBridge />
            <MicToggleButton />
          </LiveKitRoom>
        ) : (
          <button
            type="button"
            onClick={() => void connectRoom()}
            disabled={connecting}
            title="เชื่อมต่อห้องใหม่"
            aria-label="เชื่อมต่อห้องใหม่"
            style={{
              width: 38,
              height: 38,
              borderRadius: '50%',
              border: '1px solid rgba(16, 185, 129, 0.45)',
              background: 'rgba(240, 253, 244, 0.9)',
              color: '#047857',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: connecting ? 'wait' : 'pointer',
              boxShadow: '0 6px 20px rgba(74, 110, 128, 0.14)',
            }}
          >
            <RefreshCw size={16} />
          </button>
        )}
      </div>
    </div>
  )
}

export default memo(VoiceChat)
