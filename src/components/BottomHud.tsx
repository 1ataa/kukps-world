import { useEffect, useRef, useState } from 'react'
import { Smile } from 'lucide-react'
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

const EMOTE_OPTIONS: Array<{ id: PlayerEmote; key: string; icon: string; label: string }> = [
  { id: 'wave', key: '1', icon: '👋', label: 'โบกมือ' },
  { id: 'dance', key: '2', icon: '💃', label: 'เต้น' },
  { id: 'dance2', key: '3', icon: '🕺', label: 'เต้นดุ๊กดิ๊ก' },
  { id: 'sit', key: '4', icon: '🪑', label: 'นั่งพัก' },
  { id: 'sleep', key: '5', icon: '😴', label: 'นอนเล่น' },
  { id: 'cheer', key: '6', icon: '🙌', label: 'ดีใจ' },
  { id: 'love', key: '7', icon: '💗', label: 'ส่งใจ' },
]

export default function BottomHud() {
  const [emote, setEmote] = useState<PlayerEmote>(localPlayerState.emote)
  const [seatId, setSeatId] = useState<string | null>(localPlayerState.currentSeatId ?? null)
  const [ridingId, setRidingId] = useState<string | null>(localPlayerState.ridingId ?? null)
  const [emoteMenuOpen, setEmoteMenuOpen] = useState(false)
  const menuWrapRef = useRef<HTMLDivElement>(null)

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

  const triggerEmote = (id: PlayerEmote) => {
    if (localPlayerState.emote === id) {
      standUp()
    } else {
      clearLocalOccupancy()
      setLocalEmote(id)
    }
    setEmoteMenuOpen(false)
  }

  // Close emote popover when clicking outside
  useEffect(() => {
    if (!emoteMenuOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setEmoteMenuOpen(false)
      }
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [emoteMenuOpen])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return

      const digitMap: Record<string, PlayerEmote> = {
        Digit1: 'wave',
        Digit2: 'dance',
        Digit3: 'dance2',
        Digit4: 'sit',
        Digit5: 'sleep',
        Digit6: 'cheer',
        Digit7: 'love',
      }
      const mapped = digitMap[e.code]
      if (mapped) {
        clearLocalOccupancy()
        setLocalEmote(mapped)
        setEmoteMenuOpen(false)
      } else if (e.code === 'Escape') {
        setEmoteMenuOpen(false)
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

  const activeOpt = EMOTE_OPTIONS.find((o) => o.id === emote)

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
        <div ref={menuWrapRef} style={{ position: 'relative' }}>
          {emoteMenuOpen && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                bottom: 34,
                right: 0,
                zIndex: 250,
                width: 214,
                padding: 8,
                borderRadius: 14,
                background: 'rgba(15, 23, 42, 0.78)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.28)',
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 5,
              }}
            >
              {EMOTE_OPTIONS.map((opt) => {
                const active = emote === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation()
                      triggerEmote(opt.id)
                    }}
                    style={{
                      height: 30,
                      padding: '0 8px',
                      borderRadius: 9,
                      border: active
                        ? '1px solid rgba(110, 231, 183, 0.65)'
                        : '1px solid rgba(255, 255, 255, 0.12)',
                      background: active
                        ? 'rgba(16, 185, 129, 0.36)'
                        : 'rgba(255, 255, 255, 0.06)',
                      color: active ? '#ecfdf5' : '#f1f5f9',
                      fontSize: 11,
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                    }}
                  >
                    <span>{opt.icon}</span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {opt.label}
                    </span>
                  </button>
                )
              })}
            </div>
          )}

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              setEmoteMenuOpen((prev) => !prev)
            }}
            aria-label="เลือกท่าทาง Emote"
            title="ท่าทาง (ปุ่มลัด 1–7)"
            style={{
              height: 28,
              padding: '0 11px',
              borderRadius: 999,
              border:
                emoteMenuOpen || activeOpt
                  ? '1px solid rgba(110, 231, 183, 0.6)'
                  : '1px solid rgba(255, 255, 255, 0.16)',
              background:
                emoteMenuOpen || activeOpt
                  ? 'rgba(16, 185, 129, 0.34)'
                  : 'rgba(15, 23, 42, 0.48)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              color: '#f1f5f9',
              fontSize: 11,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: 'pointer',
              boxShadow: '0 3px 10px rgba(0, 0, 0, 0.16)',
              whiteSpace: 'nowrap',
            }}
          >
            {activeOpt ? <span>{activeOpt.icon}</span> : <Smile size={13} />}
            <span>{activeOpt ? activeOpt.label : 'ท่าทาง'}</span>
          </button>
        </div>
      )}

      {!isOccupied && <ChatInput />}
    </div>
  )
}
