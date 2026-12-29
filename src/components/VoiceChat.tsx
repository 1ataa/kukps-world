import { memo, useState } from 'react'
import { LiveKitRoom, RoomAudioRenderer, useLocalParticipant } from '@livekit/components-react'
import { Mic, MicOff, Phone, PhoneOff } from 'lucide-react'
import { PlayerSyncBridge } from '../hooks/usePlayerSync'

const ROOM_NAME = 'kukps-main'
const LIVEKIT_URL = import.meta.env.VITE_LIVEKIT_URL?.trim() ?? ''
const TOKEN_URL = import.meta.env.VITE_LIVEKIT_TOKEN_URL?.trim() ?? ''
const ROOM_OPTIONS = {
  audioCaptureDefaults: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
}

interface RoomControlsProps {
  onLeave: () => void
}

function RoomControls({ onLeave }: RoomControlsProps) {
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
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <button
        type="button"
        onClick={onLeave}
        title={`ออกจากห้องเสียง ${ROOM_NAME}`}
        style={{
          height: 40,
          padding: '0 14px',
          borderRadius: 999,
          border: '1px solid rgba(239, 68, 68, 0.35)',
          background: 'rgba(254, 242, 242, 0.9)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          color: '#b91c1c',
          fontSize: 12,
          fontWeight: 600,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          cursor: 'pointer',
          boxShadow: '0 6px 20px rgba(74, 110, 128, 0.14)',
        }}
      >
        <PhoneOff size={15} />
        ออก ({ROOM_NAME})
      </button>

      <button
        type="button"
        onClick={() => void toggleMic()}
        disabled={busy}
        aria-label={isMicrophoneEnabled ? 'ปิดไมโครโฟน' : 'เปิดไมโครโฟน'}
        title={isMicrophoneEnabled ? 'ไมค์เปิดอยู่ (คลิกเพื่อปิด)' : 'ไมค์ปิดอยู่ (คลิกเพื่อเปิด)'}
        style={{
          width: 48,
          height: 48,
          borderRadius: '50%',
          border: `2px solid ${isMicrophoneEnabled ? '#22c55e' : 'rgba(255, 255, 255, 0.85)'}`,
          background: isMicrophoneEnabled ? 'rgba(240, 253, 244, 0.9)' : 'rgba(255, 251, 245, 0.84)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          color: isMicrophoneEnabled ? '#15803d' : '#526056',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: busy ? 'wait' : 'pointer',
          boxShadow: isMicrophoneEnabled
            ? '0 0 0 4px rgba(34, 197, 94, 0.25), 0 6px 20px rgba(34, 197, 94, 0.3)'
            : '0 6px 20px rgba(74, 110, 128, 0.16)',
          transition: 'all 140ms ease',
        }}
      >
        {isMicrophoneEnabled ? <Mic size={20} /> : <MicOff size={20} />}
      </button>
    </div>
  )
}

function VoiceChat() {
  const [connected, setConnected] = useState(false)
  const [joining, setJoining] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [token, setToken] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleJoin = async () => {
    if (joining) return
    setError(null)

    if (!LIVEKIT_URL) {
      setError('ไม่พบค่า VITE_LIVEKIT_URL ใน .env')
      return
    }
    if (!TOKEN_URL) {
      setError('ไม่พบค่า VITE_LIVEKIT_TOKEN_URL ใน .env')
      return
    }

    const identity =
      displayName.trim() || `player-${Math.random().toString(36).slice(2, 8)}`

    setJoining(true)
    try {
      const res = await fetch(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room: ROOM_NAME, identity }),
      })
      const data = (await res.json().catch(() => ({}))) as { token?: string; error?: string }
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'ขอ Token ไม่สำเร็จ')
      }
      setToken(data.token)
      setConnected(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เชื่อมต่อห้องเสียงไม่สำเร็จ')
    } finally {
      setJoining(false)
    }
  }

  const handleLeave = () => {
    setConnected(false)
    setToken('')
  }

  const stopKeyPropagation = (e: React.KeyboardEvent) => {
    e.stopPropagation()
  }

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 16,
        right: 16,
        zIndex: 20,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: 8,
      }}
    >
      {error && (
        <div
          style={{
            padding: '5px 10px',
            borderRadius: 10,
            background: 'rgba(254, 242, 242, 0.94)',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            fontSize: 11,
            maxWidth: 240,
            boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
          }}
        >
          {error}
        </div>
      )}

      {connected && token && LIVEKIT_URL ? (
        <LiveKitRoom
          serverUrl={LIVEKIT_URL}
          token={token}
          connect={connected}
          audio={false}
          video={false}
          options={ROOM_OPTIONS}
          onDisconnected={handleLeave}
          onError={(err) => {
            setError(err.message || 'เชื่อมต่อ LiveKit ไม่สำเร็จ')
            setConnected(false)
            setToken('')
          }}
          style={{ display: 'contents' }}
        >
          <RoomAudioRenderer />
          <PlayerSyncBridge />
          <RoomControls onLeave={handleLeave} />
        </LiveKitRoom>
      ) : (
        <div
          onKeyDown={stopKeyPropagation}
          onKeyUp={stopKeyPropagation}
          style={{ display: 'flex', alignItems: 'center', gap: 8 }}
        >
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="ชื่อเล่น"
            aria-label="ชื่อเล่น"
            style={{
              width: 132,
              height: 40,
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

          <button
            type="button"
            onClick={() => void handleJoin()}
            disabled={joining}
            title={`เข้าห้องเสียง ${ROOM_NAME}`}
            style={{
              height: 40,
              padding: '0 14px',
              borderRadius: 999,
              border: '1px solid rgba(76, 140, 100, 0.4)',
              background: 'rgba(240, 253, 244, 0.88)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              color: '#2f5b42',
              fontSize: 12,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              cursor: joining ? 'wait' : 'pointer',
              boxShadow: '0 6px 20px rgba(74, 110, 128, 0.14)',
            }}
          >
            <Phone size={15} />
            {joining ? 'กำลังเข้า...' : 'เข้าห้องเสียง'}
          </button>
        </div>
      )}
    </div>
  )
}

export default memo(VoiceChat)
