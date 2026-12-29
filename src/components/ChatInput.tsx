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
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '4px 6px 4px 12px',
        borderRadius: 999,
        background: 'rgba(255, 255, 255, 0.85)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        border: '1px solid #10B981',
        boxShadow: '0 6px 20px rgba(16, 185, 129, 0.14)',
      }}
    >
      <input
        type="text"
        value={chatText}
        onChange={(e) => setChatText(e.target.value)}
        placeholder="พิมพ์ข้อความ... (Enter)"
        maxLength={80}
        style={{
          width: 'clamp(108px, 30vw, 170px)',
          border: 'none',
          background: 'transparent',
          color: '#1f2937',
          fontSize: 12,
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
          background: '#059669',
          color: '#fff',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
        }}
      >
        <Send size={13} />
      </button>
    </form>
  )
}
