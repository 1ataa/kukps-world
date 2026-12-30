import { useState } from 'react'
import { Check, Copy, ExternalLink, X } from 'lucide-react'
import { useAppSettings } from '../hooks/useAppSettings'

const DISMISS_STORAGE_KEY = 'kukps_inapp_banner_dismissed'

const IN_APP_KEYWORDS =
  /Instagram|Line\/|Line\s|BytedanceWebview|TikTok|FBAN|FBAV|Messenger|YelloTalk|yello/i

export function isInAppBrowser(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false

  // Never trigger on Add-to-Home-Screen / standalone PWA mode
  const nav = navigator as Navigator & { standalone?: boolean }
  if (nav.standalone === true) return false
  if (window.matchMedia?.('(display-mode: standalone)').matches) return false

  const ua = navigator.userAgent || ''

  // Known in-app browser keywords
  if (IN_APP_KEYWORDS.test(ua)) return true

  // Android WebView patterns
  if (ua.includes('; wv)') || /Version\/\d+\.\d+.*Chrome\//i.test(ua)) return true

  // iOS In-App WebView (exclude Safari and normal iOS third-party browsers)
  const isIos = /iPhone|iPad|iPod/i.test(ua)
  const isNormalIosBrowser = /CriOS|EdgiOS|FxiOS/i.test(ua)
  if (isIos && !isNormalIosBrowser && /AppleWebKit/i.test(ua) && !/Safari\//i.test(ua)) {
    return true
  }

  return false
}

export function copyTextWithFallback(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => fallbackExecCopy(text))
  }
  return Promise.resolve(fallbackExecCopy(text))
}

function fallbackExecCopy(text: string): boolean {
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.top = '-9999px'
    ta.style.left = '-9999px'
    ta.style.fontSize = '16px'
    document.body.appendChild(ta)
    ta.focus()
    ta.select()
    ta.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

export default function InAppBrowserBanner() {
  const { isPhotoMode } = useAppSettings()
  const [visible, setVisible] = useState<boolean>(() => {
    try {
      if (window.sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1') return false
    } catch {
      // Ignore storage errors
    }
    return isInAppBrowser()
  })
  const [copied, setCopied] = useState(false)

  if (!visible || isPhotoMode) return null

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation()
    const url = window.location.href
    void copyTextWithFallback(url).then((ok) => {
      if (ok) {
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2200)
      }
    })
  }

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation()
    setVisible(false)
    try {
      window.sessionStorage.setItem(DISMISS_STORAGE_KEY, '1')
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      role="status"
      style={{
        position: 'fixed',
        top: 'max(54px, calc(env(safe-area-inset-top) + 48px))',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 880,
        maxWidth: 'calc(100vw - 24px)',
        padding: '7px 10px',
        borderRadius: 14,
        background: 'rgba(15, 23, 42, 0.80)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        border: '1px solid rgba(251, 191, 36, 0.38)',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.26)',
        color: '#f8fafc',
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 7,
      }}
    >
      <span
        style={{
          fontSize: 11.5,
          fontWeight: 600,
          lineHeight: 1.3,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          color: '#fef3c7',
        }}
      >
        <ExternalLink size={13} style={{ flexShrink: 0 }} />
        <span>เปิดใน Safari / Chrome เพื่อเก็บตัวละครและเงินไว้ถาวร</span>
      </span>

      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={handleCopy}
          style={{
            height: 26,
            padding: '0 9px',
            borderRadius: 999,
            border: '1px solid rgba(110, 231, 183, 0.55)',
            background: copied ? 'rgba(16, 185, 129, 0.85)' : 'rgba(16, 185, 129, 0.28)',
            color: '#ecfdf5',
            fontSize: 11,
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          <span>{copied ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={handleDismiss}
          aria-label="ปิดการแจ้งเตือน"
          style={{
            height: 26,
            padding: '0 8px',
            borderRadius: 999,
            border: '1px solid rgba(255, 255, 255, 0.18)',
            background: 'rgba(255, 255, 255, 0.1)',
            color: '#e2e8f0',
            fontSize: 11,
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 3,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          <X size={12} />
          <span>ปิด</span>
        </button>
      </div>
    </div>
  )
}
