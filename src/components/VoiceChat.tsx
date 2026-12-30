import { memo, useCallback, useEffect, useRef, useState } from 'react'
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useLocalParticipant,
  useMaybeRoomContext,
} from '@livekit/components-react'
import { Mic, MicOff, Pencil, RefreshCw } from 'lucide-react'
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
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        void toggleMic()
      }}
      disabled={busy}
      aria-label={isMicrophoneEnabled ? 'ปิดไมโครโฟน' : 'เปิดไมโครโฟน'}
      title={isMicrophoneEnabled ? 'ไมค์เปิดอยู่ (คลิกเพื่อปิด)' : 'ไมค์ปิดอยู่ (คลิกเพื่อเปิด)'}
      className={`hud-icon-btn${isMicrophoneEnabled ? ' active' : ''}`}
      style={{
        cursor: busy ? 'wait' : 'pointer',
        boxShadow: isMicrophoneEnabled
          ? '0 0 0 2px rgba(52, 211, 153, 0.28), 0 4px 12px rgba(0, 0, 0, 0.16)'
          : undefined,
      }}
    >
      {isMicrophoneEnabled ? <Mic size={15} /> : <MicOff size={15} />}
    </button>
  )
}

function VoiceChat() {
  const [displayName, setDisplayName] = useState<string>(() => getInitialName())
  const [token, setToken] = useState('')
  const [connected, setConnected] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editingName, setEditingName] = useState(false)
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
    <div className="voice-hud" onPointerDown={(e) => e.stopPropagation()}>
      {error && (
        <div
          style={{
            position: 'absolute',
            top: 40,
            right: 0,
            padding: '4px 9px',
            borderRadius: 10,
            background: 'rgba(127, 29, 29, 0.82)',
            border: '1px solid rgba(252, 165, 165, 0.45)',
            color: '#fee2e2',
            fontSize: 10.5,
            maxWidth: 200,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            boxShadow: '0 4px 12px rgba(0,0,0,0.16)',
          }}
        >
          {error}
        </div>
      )}

      {editingName ? (
        <input
          type="text"
          autoFocus
          value={displayName}
          onChange={(e) => handleNameChange(e.target.value)}
          onBlur={() => setEditingName(false)}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter' || e.key === 'Escape') {
              setEditingName(false)
            }
          }}
          onKeyUp={(e) => e.stopPropagation()}
          placeholder="ชื่อเล่น"
          aria-label="แก้ไขชื่อเล่น"
          maxLength={24}
          style={{
            width: 'clamp(92px, 24vw, 124px)',
            height: 30,
            padding: '0 10px',
            borderRadius: 999,
            border: '1px solid rgba(110, 231, 183, 0.55)',
            background: 'rgba(15, 23, 42, 0.68)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            color: '#f8fafc',
            fontSize: 16,
            outline: 'none',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.16)',
          }}
        />
      ) : (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            setEditingName(true)
          }}
          title="แตะเพื่อเปลี่ยนชื่อ"
          aria-label="เปลี่ยนชื่อผู้เล่น"
          style={{
            height: 30,
            maxWidth: 'clamp(82px, 22vw, 122px)',
            padding: '0 9px',
            borderRadius: 999,
            border: '1px solid rgba(255, 255, 255, 0.15)',
            background: 'rgba(15, 23, 42, 0.46)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            color: 'rgba(241, 245, 249, 0.92)',
            fontSize: 11,
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.14)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
          }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {displayName || 'ผู้เล่น'}
          </span>
          <Pencil size={10} style={{ opacity: 0.7, flexShrink: 0 }} />
        </button>
      )}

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
          onClick={(e) => {
            e.stopPropagation()
            void connectRoom()
          }}
          disabled={connecting}
          title="เชื่อมต่อห้องใหม่"
          aria-label="เชื่อมต่อห้องใหม่"
          className="hud-icon-btn"
          style={{ cursor: connecting ? 'wait' : 'pointer' }}
        >
          <RefreshCw size={14} />
        </button>
      )}
    </div>
  )
}

export default memo(VoiceChat)
