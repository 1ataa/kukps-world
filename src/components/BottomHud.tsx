import { useEffect, useState } from 'react'
import ChatInput from './ChatInput'
import {
  localPlayerState,
  setLocalEmote,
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

  useEffect(() => {
    return subscribeLocalUi(() => {
      setEmote(localPlayerState.emote)
    })
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return

      if (e.code === 'Digit1') setLocalEmote('wave')
      else if (e.code === 'Digit2') setLocalEmote('dance')
      else if (e.code === 'Digit3') setLocalEmote('sit')
      else if (e.code === 'Escape') setLocalEmote('idle')
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="bottom-hud">
      {/* Emote buttons */}
      <div style={{ display: 'flex', gap: 6 }}>
        {EMOTE_BUTTONS.map((btn) => {
          const active = emote === btn.id
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => setLocalEmote(active ? 'idle' : btn.id)}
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

      <ChatInput />
    </div>
  )
}
