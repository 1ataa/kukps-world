import { useState } from 'react'
import { Send } from 'lucide-react'
import { sendLocalChat } from '../hooks/usePlayerSync'

export default function ChatInput() {
  const [chatText, setChatText] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!chatText.trim()) return
    sendLocalChat(chatText)
    setChatText('')
  }

  const stopKeyPropagation = (e: React.KeyboardEvent) => {
    e.stopPropagation()
  }

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={stopKeyPropagation}
      onKeyUp={stopKeyPropagation}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '3px 4px 3px 12px',
        borderRadius: 999,
        background: 'rgba(15, 23, 42, 0.50)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        border: '1px solid rgba(255, 255, 255, 0.16)',
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.16)',
      }}
    >
      <input
        type="text"
        value={chatText}
        onChange={(e) => setChatText(e.target.value)}
        placeholder="พิมพ์ข้อความ..."
        maxLength={80}
        className="text-base"
        style={{
          width: 'clamp(112px, 30vw, 176px)',
          border: 'none',
          background: 'transparent',
          color: '#f1f5f9',
          fontSize: 16,
          lineHeight: 1.25,
          outline: 'none',
        }}
      />
      <button
        type="submit"
        aria-label="ส่งข้อความ"
        style={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          border: 'none',
          background: 'rgba(52, 168, 130, 0.84)',
          color: '#f8fafc',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          flexShrink: 0,
        }}
      >
        <Send size={13} />
      </button>
    </form>
  )
}
