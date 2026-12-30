import { useEffect, useRef, useState } from 'react'
import { ChevronDown, MessageCircle } from 'lucide-react'
import {
  getChatHistory,
  subscribeChatHistory,
  type ChatLogMessage,
} from '../hooks/usePlayerSync'
import { useAppSettings } from '../hooks/useAppSettings'

const NAME_PASTELS = [
  '#86efac', // mint
  '#93c5fd', // sky
  '#f9a8d4', // pink
  '#fde047', // warm yellow
  '#c4b5fd', // lavender
  '#fdba74', // peach
  '#67e8f9', // cyan
  '#fca5a5', // coral
]

function getSenderColor(senderId: string): string {
  let hash = 0
  for (let i = 0; i < senderId.length; i++) {
    hash = (hash * 31 + senderId.charCodeAt(i)) | 0
  }
  return NAME_PASTELS[Math.abs(hash) % NAME_PASTELS.length]
}

function formatTime(ts: number): string {
  const d = new Date(ts)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

export default function ChatHistory() {
  const { isPhotoMode } = useAppSettings()
  const [messages, setMessages] = useState<ChatLogMessage[]>(() => getChatHistory())
  const [expanded, setExpanded] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.innerWidth >= 768 && window.innerHeight >= 560
      : true,
  )
  const [unreadCount, setUnreadCount] = useState(0)

  const listRef = useRef<HTMLDivElement>(null)
  const expandedRef = useRef(expanded)
  const prevLenRef = useRef(messages.length)
  const isAtBottomRef = useRef(true)

  expandedRef.current = expanded

  useEffect(() => {
    return subscribeChatHistory(() => {
      const next = getChatHistory()
      const added = Math.max(0, next.length - prevLenRef.current)
      prevLenRef.current = next.length
      setMessages(next)
      if (!expandedRef.current && added > 0) {
        const last = next[next.length - 1]
        if (last && !last.isSelf) {
          setUnreadCount((c) => Math.min(99, c + added))
        }
      }
    })
  }, [])

  // Auto-scroll to bottom when new messages arrive ONLY if user is already at/near bottom
  useEffect(() => {
    if (!expanded) return
    const el = listRef.current
    if (!el) return
    if (isAtBottomRef.current) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages, expanded])

  const handleScroll = () => {
    const el = listRef.current
    if (!el) return
    isAtBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 36
  }

  const toggleExpanded = (e: React.MouseEvent) => {
    e.stopPropagation()
    setExpanded((prev) => {
      const next = !prev
      if (next) {
        setUnreadCount(0)
        isAtBottomRef.current = true
      }
      return next
    })
  }

  if (isPhotoMode) return null

  const stopAll = (e: React.SyntheticEvent) => {
    e.stopPropagation()
  }

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={toggleExpanded}
        onPointerDown={stopAll}
        onTouchStart={stopAll}
        onWheel={stopAll}
        aria-label="เปิดประวัติแชท"
        style={{
          height: 32,
          padding: '0 11px',
          borderRadius: 999,
          border: '1px solid rgba(255, 255, 255, 0.25)',
          background: 'rgba(15, 23, 42, 0.56)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          color: '#f8fafc',
          fontSize: 11.5,
          fontWeight: 700,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          cursor: 'pointer',
          boxShadow: '0 4px 14px rgba(0, 0, 0, 0.18)',
        }}
      >
        <MessageCircle size={14} />
        <span>แชท</span>
        {unreadCount > 0 && (
          <span
            style={{
              minWidth: 18,
              height: 18,
              padding: '0 5px',
              borderRadius: 999,
              background: '#ef4444',
              color: '#ffffff',
              fontSize: 10.5,
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {unreadCount}
          </span>
        )}
      </button>
    )
  }

  return (
    <div
      onClick={stopAll}
      onPointerDown={stopAll}
      onTouchStart={stopAll}
      onWheel={stopAll}
      style={{
        width: 'min(276px, 76vw)',
        borderRadius: 14,
        background: 'rgba(15, 23, 42, 0.52)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        border: '1px solid rgba(255, 255, 255, 0.16)',
        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.18)',
        color: '#ffffff',
        overflow: 'hidden',
        touchAction: 'pan-y',
        overscrollBehavior: 'contain',
      }}
    >
      {/* Compact Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '5px 10px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          fontSize: 11,
          fontWeight: 700,
          color: 'rgba(241, 245, 249, 0.9)',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <MessageCircle size={12} />
          ประวัติแชท
        </span>
        <button
          type="button"
          onClick={toggleExpanded}
          onPointerDown={stopAll}
          aria-label="ย่อประวัติแชท"
          title="ย่อประวัติแชท"
          style={{
            width: 22,
            height: 22,
            borderRadius: 6,
            border: 'none',
            background: 'rgba(255, 255, 255, 0.12)',
            color: '#f8fafc',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            padding: 0,
          }}
        >
          <ChevronDown size={13} />
        </button>
      </div>

      {/* Scrollable Message List */}
      <div
        ref={listRef}
        onScroll={handleScroll}
        onWheel={stopAll}
        onTouchStart={stopAll}
        onPointerDown={stopAll}
        style={{
          maxHeight: 152,
          overflowY: 'auto',
          padding: '7px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          fontSize: 12,
          lineHeight: 1.4,
          touchAction: 'pan-y',
          overscrollBehavior: 'contain',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {messages.length === 0 ? (
          <div style={{ color: 'rgba(226, 232, 240, 0.65)', fontSize: 11.5 }}>
            ยังไม่มีข้อความ... ลองพิมพ์ทักทายเพื่อนได้เลย!
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              style={{
                wordBreak: 'break-word',
                overflowWrap: 'anywhere',
                color: m.isSystem ? '#fde68a' : undefined,
              }}
            >
              {m.isSystem ? (
                <span style={{ fontSize: 11.5, fontStyle: 'italic' }}>
                  [{m.senderName}] {m.text}
                </span>
              ) : (
                <>
                  {m.isOwner && (
                    <svg
                      width="11"
                      height="11"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      style={{
                        display: 'inline-block',
                        verticalAlign: '-1px',
                        marginRight: 3,
                      }}
                    >
                      <path
                        d="M12 2.4l2.9 6.1 6.7.9-4.9 4.7 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6-4.9-4.7 6.7-.9L12 2.4z"
                        fill="#fbbf24"
                        stroke="#92400e"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                  <strong style={{ color: m.isOwner ? '#fde68a' : getSenderColor(m.senderId), fontWeight: 700 }}>
                    [{m.senderName}]
                  </strong>
                  <span>: {m.text}</span>
                </>
              )}
              <span
                style={{
                  marginLeft: 5,
                  fontSize: 10,
                  color: 'rgba(226, 232, 240, 0.55)',
                  whiteSpace: 'nowrap',
                }}
              >
                {formatTime(m.timestamp)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
