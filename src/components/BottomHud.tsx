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
          onClick={standUp}
          style={{
            height: 32,
            padding: '0 14px',
            borderRadius: 999,
            border: '1.5px solid #059669',
            background: 'rgba(255, 252, 248, 0.94)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            color: '#047857',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(74, 110, 128, 0.16)',
          }}
        >
          {exitLabel}
        </button>
      ) : (
        <div style={{ display: 'flex', gap: 6 }}>
          {EMOTE_BUTTONS.map((btn) => {
            const active = emote === btn.id
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => {
                  if (active) {
                    standUp()
                  } else {
                    clearLocalOccupancy()
                    setLocalEmote(btn.id)
                  }
                }}
                style={{
                  height: 30,
                  padding: '0 10px',
                  borderRadius: 999,
                  border: active ? '1.5px solid #059669' : '1px solid rgba(255, 255, 255, 0.85)',
                  background: active ? 'rgba(236, 253, 245, 0.94)' : 'rgba(255, 251, 245, 0.8)',
                  backdropFilter: 'blur(8px)',
                  WebkitBackdropFilter: 'blur(8px)',
                  color: active ? '#047857' : '#49574d',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(74, 110, 128, 0.14)',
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
