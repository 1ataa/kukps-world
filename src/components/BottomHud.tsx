import { useEffect, useState } from 'react'
import ChatInput from './ChatInput'
import ChatHistory from './ChatHistory'
import {
  clearLocalOccupancy,
  localPlayerState,
  setLocalEmote,
  setPendingSeatTarget,
  subscribeLocalUi,
  type PlayerEmote,
} from '../hooks/usePlayerSync'

const EMOTE_BUTTONS: Array<{ id: PlayerEmote; key: string; label: string }> = [
  { id: 'wave', key: '1', label: 'โบกมือ' },
  { id: 'dance', key: '2', label: 'เต้น' },
  { id: 'sit', key: '3', label: 'นั่ง' },
]

export default function BottomHud() {
  const [emote, setEmote] = useState<PlayerEmote>(localPlayerState.emote)
  const [seatId, setSeatId] = useState<string | null>(localPlayerState.currentSeatId ?? null)
  const [ridingId, setRidingId] = useState<string | null>(localPlayerState.ridingId ?? null)

  useEffect(() => {
    return subscribeLocalUi(() => {
      setEmote(localPlayerState.emote)
      setSeatId(localPlayerState.currentSeatId ?? null)
      setRidingId(localPlayerState.ridingId ?? null)
    })
  }, [])

  const standUp = () => {
    clearLocalOccupancy()
    setPendingSeatTarget(null)
    setLocalEmote('idle')
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return

      if (e.code === 'Digit1') {
        clearLocalOccupancy()
        setLocalEmote('wave')
      } else if (e.code === 'Digit2') {
        clearLocalOccupancy()
        setLocalEmote('dance')
      } else if (e.code === 'Digit3') {
        setLocalEmote('sit')
      } else if (e.code === 'Escape') {
        standUp()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const isOccupied = Boolean(seatId || ridingId || emote === 'sit')
  const exitLabel = ridingId?.startsWith('elephant-')
    ? 'ลงจากหลังช้าง [E]'
    : ridingId
      ? 'ลงจากเครื่องเล่น [E]'
      : 'ลุกออก [E]'

  return (
    <div className="bottom-hud">
      {!isOccupied && <ChatHistory />}
      {isOccupied ? (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            standUp()
          }}
          style={{
            height: 30,
            padding: '0 13px',
            borderRadius: 999,
            border: '1px solid rgba(110, 231, 183, 0.55)',
            background: 'rgba(15, 23, 42, 0.58)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            color: '#ecfdf5',
            fontSize: 11.5,
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.18)',
          }}
        >
          {exitLabel}
        </button>
      ) : (
        <div style={{ display: 'flex', gap: 5 }}>
          {EMOTE_BUTTONS.map((btn) => {
            const active = emote === btn.id
            return (
              <button
                key={btn.id}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation()
                  if (active) {
                    standUp()
                  } else {
                    clearLocalOccupancy()
                    setLocalEmote(btn.id)
                  }
                }}
                style={{
                  height: 26,
                  padding: '0 9px',
                  borderRadius: 999,
                  border: active
                    ? '1px solid rgba(110, 231, 183, 0.65)'
                    : '1px solid rgba(255, 255, 255, 0.15)',
                  background: active
                    ? 'rgba(16, 185, 129, 0.38)'
                    : 'rgba(15, 23, 42, 0.46)',
                  backdropFilter: 'blur(8px)',
                  WebkitBackdropFilter: 'blur(8px)',
                  color: active ? '#ecfdf5' : 'rgba(241, 245, 249, 0.9)',
                  fontSize: 10.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  boxShadow: '0 3px 10px rgba(0, 0, 0, 0.14)',
                  whiteSpace: 'nowrap',
                }}
              >
                [{btn.key}] {btn.label}
              </button>
            )
          })}
        </div>
      )}

      {!isOccupied && <ChatInput />}
    </div>
  )
}
