import { useEffect, useState } from 'react'
import { Clock, Coins, Fish, HandHeart, User, X } from 'lucide-react'
import {
  HAND_HOLD_INTERACT_RANGE,
  SELF_PROFILE_ID,
  acceptHandHoldRequest,
  getIncomingHandHoldRequest,
  getLiveOnlineSeconds,
  getSelectedProfileId,
  isLocalOccupied,
  isWithinInteractRange,
  localPlayerState,
  rejectHandHoldRequest,
  remotePlayersMap,
  sendHandHoldRequest,
  setSelectedProfileId,
  stopHandHolding,
  subscribeHandHold,
  subscribeLocalUi,
  subscribeSelectedProfile,
  type IncomingHandHoldRequest,
} from '../hooks/usePlayerSync'
import { economyState } from '../hooks/useGameEconomy'
import { useAppSettings } from '../hooks/useAppSettings'

function formatOnlineLabel(seconds?: number): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return '—'
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (h > 0) return `${h} ชม. ${m} นาที`
  if (m > 0) return `${m} นาที`
  return `${s} วินาที`
}

export function PlayerProfileModal() {
  const { isPhotoMode } = useAppSettings()
  const [targetId, setTargetId] = useState<string | null>(() => getSelectedProfileId())
  const [, setTick] = useState(0)
  const [sentNotice, setSentNotice] = useState(false)

  useEffect(() => {
    return subscribeSelectedProfile((id) => {
      setTargetId(id)
      setSentNotice(false)
    })
  }, [])

  // Refresh profile distance & live money/bio while open
  useEffect(() => {
    if (!targetId) return
    const id = window.setInterval(() => setTick((t) => t + 1), 250)
    return () => window.clearInterval(id)
  }, [targetId])

  useEffect(() => {
    if (!targetId) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setSelectedProfileId(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [targetId])

  if (!targetId || isPhotoMode) return null
  const isSelf = targetId === SELF_PROFILE_ID
  const peer = isSelf
    ? {
        name: localPlayerState.name || 'ผู้เล่น',
        bio: localPlayerState.bio ?? '',
        money: economyState.money,
        onlineSeconds: getLiveOnlineSeconds(),
        fishCount: economyState.fishCount,
        isOwner: Boolean(localPlayerState.isOwner),
        x: localPlayerState.x,
        z: localPlayerState.z,
        holdingWithId: localPlayerState.holdingWithId ?? null,
        occupiedSlotId: localPlayerState.occupiedSlotId ?? null,
        currentSeatId: localPlayerState.currentSeatId ?? null,
        ridingId: localPlayerState.ridingId ?? null,
      }
    : remotePlayersMap.get(targetId)
  if (!peer) return null

  const withinRange = !isSelf && isWithinInteractRange(peer.x, peer.z, HAND_HOLD_INTERACT_RANGE)
  const selfBusy = isLocalOccupied() || Boolean(localPlayerState.holdingWithId)
  const peerBusy = Boolean(
    peer.holdingWithId || peer.occupiedSlotId || peer.currentSeatId || peer.ridingId,
  )
  const canRequest = !isSelf && withinRange && !selfBusy && !peerBusy && !sentNotice

  let buttonText = '🤝 ขอจูงมือ'
  if (sentNotice) {
    buttonText = 'ส่งคำขอจูงมือแล้ว...'
  } else if (localPlayerState.holdingWithId === targetId) {
    buttonText = 'กำลังจูงมือกันอยู่'
  } else if (selfBusy) {
    buttonText = 'คุณกำลังไม่ว่างอยู่'
  } else if (peerBusy) {
    buttonText = 'เพื่อนกำลังไม่ว่างอยู่'
  } else if (!withinRange) {
    buttonText = 'เข้าใกล้กว่านี้เพื่อขอจูงมือ'
  }

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        setSelectedProfileId(null)
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 920,
        background: 'rgba(15, 23, 42, 0.25)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(310px, calc(100vw - 32px))',
          padding: 16,
          borderRadius: 18,
          background: 'rgba(15, 23, 42, 0.82)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.34)',
          color: '#f1f5f9',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: 'rgba(16, 185, 129, 0.22)',
                border: '1px solid rgba(110, 231, 183, 0.4)',
                color: '#6ee7b7',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <User size={16} />
            </span>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  color: peer.isOwner ? '#fef3c7' : '#f8fafc',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  minWidth: 0,
                }}
              >
                {peer.isOwner && (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    aria-label="เจ้าของเกม"
                    style={{ flexShrink: 0 }}
                  >
                    <path
                      d="M12 2.4l2.9 6.1 6.7.9-4.9 4.7 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6-4.9-4.7 6.7-.9L12 2.4z"
                      fill="#fbbf24"
                      stroke="#92400e"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
                <span
                  style={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {peer.name || targetId}
                </span>
              </div>
              <div style={{ fontSize: 11, color: 'rgba(203, 213, 225, 0.72)' }}>
                {isSelf
                  ? peer.isOwner
                    ? 'เจ้าของเกม (คุณ)'
                    : 'โปรไฟล์ของคุณ'
                  : peer.isOwner
                    ? 'เจ้าของเกม'
                    : 'โปรไฟล์เพื่อน'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSelectedProfileId(null)}
            aria-label="ปิดโปรไฟล์"
            style={{
              width: 28,
              height: 28,
              borderRadius: '50%',
              border: 'none',
              background: 'rgba(255, 255, 255, 0.1)',
              color: '#e2e8f0',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={14} />
          </button>
        </div>

        {/* Bio box */}
        <div
          style={{
            padding: '9px 11px',
            borderRadius: 12,
            background: 'rgba(255, 255, 255, 0.06)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            fontSize: 12.5,
            lineHeight: 1.45,
            color: peer.bio ? '#f1f5f9' : 'rgba(203, 213, 225, 0.6)',
            wordBreak: 'break-word',
          }}
        >
          {peer.bio || 'ยังไม่ได้เขียนแนะนำตัว'}
        </div>

        {/* Stats row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div
            style={{
              padding: '8px 10px',
              borderRadius: 11,
              background: 'rgba(251, 191, 36, 0.12)',
              border: '1px solid rgba(251, 191, 36, 0.25)',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Coins size={14} color="#fde047" />
            <div>
              <div style={{ fontSize: 10, color: 'rgba(226, 232, 240, 0.7)' }}>เงินที่มี</div>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#fde68a' }}>
                {typeof peer.money === 'number' ? `${peer.money.toLocaleString()} ฿` : '—'}
              </div>
            </div>
          </div>

          <div
            style={{
              padding: '8px 10px',
              borderRadius: 11,
              background: 'rgba(56, 189, 248, 0.12)',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Clock size={14} color="#7dd3fc" />
            <div>
              <div style={{ fontSize: 10, color: 'rgba(226, 232, 240, 0.7)' }}>เวลาออนไลน์</div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#bae6fd' }}>
                {formatOnlineLabel(peer.onlineSeconds)}
              </div>
            </div>
          </div>

          <div
            style={{
              gridColumn: '1 / -1',
              padding: '8px 10px',
              borderRadius: 11,
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(52, 211, 153, 0.28)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Fish size={14} color="#6ee7b7" />
              <span style={{ fontSize: 11, color: 'rgba(226, 232, 240, 0.8)' }}>
                จำนวนการตกปลา
              </span>
            </div>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: '#a7f3d0' }}>
              {(typeof peer.fishCount === 'number' ? peer.fishCount : 0).toLocaleString()} รอบ
            </span>
          </div>
        </div>

        {/* Hand-hold request button (hidden when viewing own profile) */}
        {!isSelf && (
          <button
            type="button"
            disabled={!canRequest}
            onClick={(e) => {
              e.stopPropagation()
              if (sendHandHoldRequest(targetId)) {
                setSentNotice(true)
              }
            }}
            style={{
              height: 38,
              padding: '0 14px',
              borderRadius: 999,
              border: canRequest
                ? '1px solid rgba(244, 114, 182, 0.6)'
                : '1px solid rgba(255, 255, 255, 0.12)',
              background: canRequest
                ? 'rgba(236, 72, 153, 0.36)'
                : 'rgba(255, 255, 255, 0.08)',
              color: canRequest ? '#fdf2f8' : 'rgba(203, 213, 225, 0.62)',
              fontSize: 12.5,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              cursor: canRequest ? 'pointer' : 'not-allowed',
            }}
          >
            <HandHeart size={15} />
            <span>{buttonText}</span>
          </button>
        )}
      </div>
    </div>
  )
}

export function HandHoldHud() {
  const { isPhotoMode } = useAppSettings()
  const [incoming, setIncoming] = useState<IncomingHandHoldRequest | null>(() =>
    getIncomingHandHoldRequest(),
  )
  const [holdingWithId, setHoldingWithId] = useState<string | null>(
    localPlayerState.holdingWithId ?? null,
  )

  useEffect(() => {
    const sync = () => {
      setIncoming(getIncomingHandHoldRequest())
      setHoldingWithId(localPlayerState.holdingWithId ?? null)
    }
    const u1 = subscribeHandHold(sync)
    const u2 = subscribeLocalUi(sync)
    return () => {
      u1()
      u2()
    }
  }, [])

  if (isPhotoMode) return null

  const peerName = holdingWithId
    ? remotePlayersMap.get(holdingWithId)?.name || holdingWithId
    : null

  return (
    <>
      {/* Incoming hand-hold request prompt */}
      {incoming && !holdingWithId && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: 58,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 910,
            padding: '8px 12px',
            borderRadius: 999,
            background: 'rgba(15, 23, 42, 0.82)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            border: '1px solid rgba(244, 114, 182, 0.45)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.28)',
            color: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            maxWidth: 'calc(100vw - 24px)',
          }}
        >
          <HandHeart size={15} color="#f9a8d4" style={{ flexShrink: 0 }} />
          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {incoming.fromName} ขอจูงมือคุณ
          </span>
          <button
            type="button"
            onClick={() => acceptHandHoldRequest()}
            style={{
              height: 26,
              padding: '0 10px',
              borderRadius: 999,
              border: 'none',
              background: '#10b981',
              color: '#ffffff',
              fontSize: 11.5,
              fontWeight: 700,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            ตกลง
          </button>
          <button
            type="button"
            onClick={() => rejectHandHoldRequest()}
            style={{
              height: 26,
              padding: '0 10px',
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.2)',
              background: 'rgba(255,255,255,0.1)',
              color: '#e2e8f0',
              fontSize: 11.5,
              fontWeight: 600,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            ปฏิเสธ
          </button>
        </div>
      )}

      {/* Active hand-holding cancel pill (shown for both leader and follower) */}
      {holdingWithId && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: 58,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 905,
            padding: '6px 8px 6px 12px',
            borderRadius: 999,
            background: 'rgba(15, 23, 42, 0.76)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            border: '1px solid rgba(244, 114, 182, 0.45)',
            boxShadow: '0 8px 22px rgba(0, 0, 0, 0.24)',
            color: '#fdf2f8',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            whiteSpace: 'nowrap',
          }}
        >
          <HandHeart size={14} color="#f9a8d4" />
          <span style={{ fontSize: 11.5, fontWeight: 600 }}>จูงมือกับ {peerName}</span>
          <button
            type="button"
            onClick={() => stopHandHolding(true)}
            style={{
              height: 24,
              padding: '0 10px',
              borderRadius: 999,
              border: 'none',
              background: 'rgba(239, 68, 68, 0.85)',
              color: '#ffffff',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            ยกเลิกจูงมือ
          </button>
        </div>
      )}
    </>
  )
}
