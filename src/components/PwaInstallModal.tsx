import { useEffect, useState } from 'react'
import { Check, Copy, Download, MoreVertical, X } from 'lucide-react'
import { useAppSettings } from '../hooks/useAppSettings'
import { usePwaInstall } from '../hooks/usePwaInstall'
import { copyTextWithFallback } from './InAppBrowserBanner'
import { buildTransferCodeAsync } from './SettingsModal'

function IosShareIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v12" />
      <path d="m7 8 5-5 5 5" />
      <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </svg>
  )
}

function AddToHomeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M12 8v8" />
      <path d="M8 12h8" />
    </svg>
  )
}

export default function PwaInstallModal() {
  const { isPhotoMode } = useAppSettings()
  const { isStandalone, platformMode, isIpad, modalOpen, setModalOpen } = usePwaInstall()
  const [codeCopied, setCodeCopied] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)

  useEffect(() => {
    if (!modalOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setModalOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modalOpen, setModalOpen])

  if (!modalOpen || isStandalone || isPhotoMode) return null

  const close = () => setModalOpen(false)

  const handleCopyCode = (e: React.MouseEvent) => {
    e.stopPropagation()
    void buildTransferCodeAsync().then((code) =>
      copyTextWithFallback(code).then((ok) => {
        if (ok) {
          setCodeCopied(true)
          window.setTimeout(() => setCodeCopied(false), 2600)
        }
      }),
    )
  }

  const handleCopyLink = (e: React.MouseEvent) => {
    e.stopPropagation()
    void copyTextWithFallback(window.location.href).then((ok) => {
      if (ok) {
        setLinkCopied(true)
        window.setTimeout(() => setLinkCopied(false), 2400)
      }
    })
  }

  const isIphoneIos = platformMode === 'ios' && !isIpad

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        close()
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1020,
        background: 'rgba(15, 23, 42, 0.42)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: isIphoneIos ? 'flex-end' : 'center',
        padding: isIphoneIos ? '16px 16px max(18px, env(safe-area-inset-bottom))' : 16,
      }}
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: 'min(340px, calc(100vw - 24px))',
          padding: 16,
          borderRadius: 18,
          background: 'rgba(15, 23, 42, 0.88)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          boxShadow: '0 18px 44px rgba(0, 0, 0, 0.36)',
          color: '#f1f5f9',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Download size={17} color="#6ee7b7" />
            <span style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc' }}>
              เพิ่มไปจอโฮม / ติดตั้งแอป
            </span>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="ปิด"
            style={{
              width: 28,
              height: 28,
              borderRadius: '50%',
              border: 'none',
              background: 'rgba(255,255,255,0.1)',
              color: '#e2e8f0',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={14} />
          </button>
        </div>

        {platformMode === 'ios' && (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '9px 11px',
                  borderRadius: 12,
                  background: 'rgba(59, 130, 246, 0.16)',
                  border: '1px solid rgba(96, 165, 250, 0.3)',
                }}
              >
                <span style={{ color: '#93c5fd', flexShrink: 0 }}>
                  <IosShareIcon />
                </span>
                <span style={{ fontSize: 12.5, lineHeight: 1.4 }}>
                  <strong>1.</strong> แตะปุ่มแชร์{' '}
                  {isIpad
                    ? '(อยู่ที่มุมขวาบนของ Safari)'
                    : '(ด้านล่างกลางจอของ Safari)'}
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '9px 11px',
                  borderRadius: 12,
                  background: 'rgba(16, 185, 129, 0.16)',
                  border: '1px solid rgba(52, 211, 153, 0.3)',
                }}
              >
                <span style={{ color: '#6ee7b7', flexShrink: 0 }}>
                  <AddToHomeIcon />
                </span>
                <span style={{ fontSize: 12.5, lineHeight: 1.4 }}>
                  <strong>2.</strong> เลื่อนลงแล้วเลือก{' '}
                  <strong>&ldquo;เพิ่มไปยังหน้าจอโฮม&rdquo;</strong>
                </span>
              </div>
            </div>

            <div
              style={{
                padding: '10px 11px',
                borderRadius: 12,
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <button
                type="button"
                onClick={handleCopyCode}
                style={{
                  height: 34,
                  borderRadius: 10,
                  border: '1px solid rgba(110, 231, 183, 0.5)',
                  background: codeCopied
                    ? 'rgba(16, 185, 129, 0.85)'
                    : 'rgba(16, 185, 129, 0.25)',
                  color: '#ecfdf5',
                  fontSize: 12,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                {codeCopied ? <Check size={14} /> : <Copy size={14} />}
                <span>{codeCopied ? 'คัดลอกแล้ว ✓' : 'คัดลอกโค้ดย้ายตัวก่อนเพิ่ม'}</span>
              </button>
              <div style={{ fontSize: 11, color: 'rgba(203, 213, 225, 0.78)', textAlign: 'center' }}>
                ไว้ไปวางกู้คืนในเมนู ⚙️ หลังเปิดจากหน้าจอโฮม
              </div>
            </div>
          </>
        )}

        {platformMode === 'in-app' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ fontSize: 12.5, lineHeight: 1.5, color: '#fef3c7' }}>
              แตะ <strong>⋯</strong> หรือแชร์ → เปิดใน <strong>Safari / Chrome</strong>{' '}
              เพื่อติดตั้งแอปและเก็บตัวละครไว้ถาวร
            </div>
            <button
              type="button"
              onClick={handleCopyLink}
              style={{
                height: 34,
                borderRadius: 10,
                border: '1px solid rgba(96, 165, 250, 0.5)',
                background: linkCopied
                  ? 'rgba(59, 130, 246, 0.85)'
                  : 'rgba(59, 130, 246, 0.28)',
                color: '#eff6ff',
                fontSize: 12,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              {linkCopied ? <Check size={14} /> : <Copy size={14} />}
              <span>{linkCopied ? 'คัดลอกลิงก์แล้ว ✓' : 'คัดลอกลิงก์'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyCode}
              style={{
                height: 34,
                borderRadius: 10,
                border: '1px solid rgba(110, 231, 183, 0.5)',
                background: codeCopied
                  ? 'rgba(16, 185, 129, 0.85)'
                  : 'rgba(16, 185, 129, 0.25)',
                color: '#ecfdf5',
                fontSize: 12,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              {codeCopied ? <Check size={14} /> : <Copy size={14} />}
              <span>{codeCopied ? 'คัดลอกแล้ว ✓' : 'คัดลอกโค้ดย้ายตัว'}</span>
            </button>
          </div>
        )}

        {platformMode === 'other' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 12,
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              fontSize: 12.5,
              lineHeight: 1.5,
            }}
          >
            <MoreVertical size={18} color="#93c5fd" style={{ flexShrink: 0 }} />
            <span>
              แตะเมนู <strong>⋮</strong> ของเบราว์เซอร์ → เลือก{' '}
              <strong>&ldquo;ติดตั้งแอป&rdquo;</strong> หรือ{' '}
              <strong>&ldquo;เพิ่มลงในหน้าจอหลัก&rdquo;</strong>
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={close}
          style={{
            height: 34,
            borderRadius: 999,
            border: '1px solid rgba(255, 255, 255, 0.18)',
            background: 'rgba(255, 255, 255, 0.1)',
            color: '#f8fafc',
            fontSize: 12.5,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          เข้าใจแล้ว
        </button>

        {/* Downward pointer arrow for iPhone Safari bottom Share button */}
        {isIphoneIos && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '50%',
              bottom: -8,
              width: 14,
              height: 14,
              background: 'rgba(15, 23, 42, 0.88)',
              borderRight: '1px solid rgba(255, 255, 255, 0.16)',
              borderBottom: '1px solid rgba(255, 255, 255, 0.16)',
              transform: 'translateX(-50%) rotate(45deg)',
            }}
          />
        )}
      </div>
    </div>
  )
}
