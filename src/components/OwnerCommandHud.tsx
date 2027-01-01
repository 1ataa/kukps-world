import { useEffect, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Coins,
  Crown,
  Feather,
  HelpCircle,
  Power,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import {
  canLocalFly,
  localPlayerState,
  ownerAddMoney,
  ownerClearHeldItem,
  ownerSetMoney,
  ownerSetPlayerFlight,
  ownerSpawnSecretItem,
  ownerTurnOff,
  pushLocalSystemChat,
  remotePlayersMap,
  setLocalFlying,
  setVirtualFlyInput,
  subscribeLocalUi,
  subscribeRemoteRoster,
} from '../hooks/usePlayerSync'
import { economyState, subscribeEconomy } from '../hooks/useGameEconomy'
import { useAppSettings } from '../hooks/useAppSettings'

let ownerPanelOpen = false
const panelListeners = new Set<(open: boolean) => void>()

function setOwnerPanelOpen(open: boolean) {
  if (ownerPanelOpen === open) return
  ownerPanelOpen = open
  panelListeners.forEach((fn) => fn(open))
}

type OwnerTab = 'flight' | 'spawn' | 'money' | 'system'

const SPAWN_OPTIONS: Array<{ alias: string; label: string; badge: string }> = [
  { alias: 'doraemon', label: 'โดราเอมอน', badge: '🔔' },
  { alias: 'chiikawa', label: 'ชีกาวะ', badge: '🤍' },
  { alias: 'elephant', label: 'ช้างแม่จิ๋ว', badge: '🐘' },
  { alias: 'baby-elephant', label: 'ลูกช้างจิ๋ว', badge: '🐘' },
  { alias: 'snowman', label: 'ตุ๊กตาหิมะ', badge: '⛄' },
  { alias: 'xmas-tree', label: 'ต้นคริสต์มาส', badge: '🎄' },
  { alias: 'giant-fish', label: 'ปลายักษ์ตำนาน', badge: '🐉' },
  { alias: 'phra-phirun', label: 'องค์พระพิรุณ', badge: '🔱' },
]

const SCALE_PRESETS = [0.5, 1.0, 1.4, 1.8]
const MONEY_PRESETS = [500, 2000, 10000]

function useOwnerLiveState() {
  const [isOwner, setIsOwner] = useState(Boolean(localPlayerState.isOwner))
  const [isFlying, setIsFlying] = useState(Boolean(localPlayerState.isFlying))
  const [flightGrantedByOwner, setFlightGrantedByOwner] = useState(
    Boolean(localPlayerState.flightGrantedByOwner),
  )
  const [money, setMoneyState] = useState(economyState.money)

  useEffect(() => {
    const syncUi = () => {
      setIsOwner(Boolean(localPlayerState.isOwner))
      setIsFlying(Boolean(localPlayerState.isFlying))
      setFlightGrantedByOwner(Boolean(localPlayerState.flightGrantedByOwner))
    }
    const syncEco = () => setMoneyState(economyState.money)
    syncUi()
    syncEco()
    const u1 = subscribeLocalUi(syncUi)
    const u2 = subscribeEconomy(syncEco)
    return () => {
      u1()
      u2()
    }
  }, [])

  return {
    isOwner,
    isFlying,
    flightGrantedByOwner,
    canFly: isOwner || flightGrantedByOwner || canLocalFly(),
    money,
  }
}

export function OwnerCommandButton() {
  const { isOwner } = useOwnerLiveState()
  const [open, setOpen] = useState(ownerPanelOpen)

  useEffect(() => {
    const fn = (next: boolean) => setOpen(next)
    panelListeners.add(fn)
    return () => {
      panelListeners.delete(fn)
    }
  }, [])

  useEffect(() => {
    if (!isOwner && open) setOwnerPanelOpen(false)
  }, [isOwner, open])

  if (!isOwner) return null

  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        setOwnerPanelOpen(!open)
      }}
      title="คำสั่งเจ้าของเกม (Owner Panel)"
      aria-label="คำสั่งเจ้าของเกม"
      className={`hud-icon-btn${open ? ' active' : ''}`}
      style={{
        borderColor: 'rgba(251, 191, 36, 0.55)',
        color: '#fde68a',
      }}
    >
      <Crown size={15} />
    </button>
  )
}

export function OwnerCommandModal() {
  const { isPhotoMode } = useAppSettings()
  const { isOwner, isFlying, money } = useOwnerLiveState()
  const [open, setOpen] = useState(ownerPanelOpen)
  const [activeTab, setActiveTab] = useState<OwnerTab>('spawn')
  const [spawnScale, setSpawnScale] = useState<number>(1.0)
  const [moneyInput, setMoneyInput] = useState<string>('1000')
  const [flyTargetName, setFlyTargetName] = useState<string>('')
  const [, setRosterTick] = useState(0)
  const [feedback, setFeedback] = useState<string | null>(null)

  useEffect(() => {
    const fn = (next: boolean) => setOpen(next)
    panelListeners.add(fn)
    return () => {
      panelListeners.delete(fn)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const unsub = subscribeRemoteRoster(() => setRosterTick((t) => t + 1))
    const id = window.setInterval(() => setRosterTick((t) => t + 1), 1000)
    return () => {
      unsub()
      window.clearInterval(id)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setOwnerPanelOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  if (!isOwner || !open || isPhotoMode) return null

  const flash = (msg: string) => {
    setFeedback(msg)
    window.setTimeout(() => setFeedback((cur) => (cur === msg ? null : cur)), 2400)
  }

  const tabs: Array<{ id: OwnerTab; label: string; icon: typeof Crown }> = [
    { id: 'spawn', label: 'เสกของ', icon: Sparkles },
    { id: 'flight', label: 'บิน', icon: Feather },
    { id: 'money', label: 'เสกเงิน', icon: Coins },
    { id: 'system', label: 'ระบบ', icon: Power },
  ]

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        setOwnerPanelOpen(false)
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 990,
        background: 'rgba(15, 23, 42, 0.42)',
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
          width: 'min(420px, calc(100vw - 24px))',
          maxHeight: '82dvh',
          overflowY: 'auto',
          padding: 16,
          borderRadius: 18,
          background: 'rgba(15, 23, 42, 0.9)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          border: '1px solid rgba(251, 191, 36, 0.35)',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.38)',
          color: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          touchAction: 'pan-y',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                width: 32,
                height: 32,
                borderRadius: 10,
                background: 'rgba(251, 191, 36, 0.16)',
                border: '1px solid rgba(251, 191, 36, 0.38)',
                color: '#fde047',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Crown size={16} />
            </span>
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 700, color: '#fef3c7' }}>
                แผงคำสั่งเจ้าของเกม
              </div>
              <div style={{ fontSize: 11, color: 'rgba(203, 213, 225, 0.72)' }}>
                เงิน {money.toLocaleString()} ฿ • สถานะบิน: {isFlying ? 'เปิดอยู่' : 'ปิด'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              setOwnerPanelOpen(false)
            }}
            aria-label="ปิดแผงคำสั่ง"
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
            }}
          >
            <X size={14} />
          </button>
        </div>

        {/* Category Tabs */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 4,
            padding: 4,
            borderRadius: 12,
            background: 'rgba(255, 255, 255, 0.06)',
          }}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation()
                  setActiveTab(tab.id)
                }}
                style={{
                  height: 32,
                  borderRadius: 9,
                  border: 'none',
                  background: active ? 'rgba(251, 191, 36, 0.24)' : 'transparent',
                  color: active ? '#fef08a' : 'rgba(226, 232, 240, 0.75)',
                  fontSize: 11.5,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  cursor: 'pointer',
                }}
              >
                <Icon size={13} />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>

        {feedback && (
          <div
            style={{
              padding: '7px 10px',
              borderRadius: 10,
              background: 'rgba(16, 185, 129, 0.18)',
              border: '1px solid rgba(52, 211, 153, 0.4)',
              color: '#a7f3d0',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            {feedback}
          </div>
        )}

        {/* Tab: Spawn Items */}
        {activeTab === 'spawn' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: 11.5, color: 'rgba(226, 232, 240, 0.8)' }}>ขนาดโมเดล:</span>
              <div style={{ display: 'flex', gap: 5 }}>
                {SCALE_PRESETS.map((sc) => {
                  const active = spawnScale === sc
                  return (
                    <button
                      key={sc}
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation()
                        setSpawnScale(sc)
                      }}
                      style={{
                        height: 26,
                        padding: '0 9px',
                        borderRadius: 999,
                        border: active
                          ? '1px solid rgba(251, 191, 36, 0.65)'
                          : '1px solid rgba(255, 255, 255, 0.14)',
                        background: active ? 'rgba(251, 191, 36, 0.25)' : 'rgba(255, 255, 255, 0.06)',
                        color: active ? '#fef08a' : '#e2e8f0',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      x{sc}
                    </button>
                  )
                })}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
              {SPAWN_OPTIONS.map((item) => (
                <button
                  key={item.alias}
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    const res = ownerSpawnSecretItem(item.alias, spawnScale)
                    flash(res.message)
                  }}
                  style={{
                    padding: '9px 10px',
                    borderRadius: 12,
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                    background: 'rgba(255, 255, 255, 0.07)',
                    color: '#f8fafc',
                    fontSize: 12.5,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 7,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span style={{ fontSize: 16 }}>{item.badge}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                const cleared = ownerClearHeldItem()
                flash(cleared ? 'เก็บของเสกออกจากมือแล้ว' : 'ตอนนี้ไม่ได้ถือของเสกอยู่')
              }}
              style={{
                height: 34,
                borderRadius: 10,
                border: '1px solid rgba(248, 113, 113, 0.4)',
                background: 'rgba(239, 68, 68, 0.16)',
                color: '#fecaca',
                fontSize: 12,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <Trash2 size={14} />
              <span>เก็บของเสกออกจากมือ (/clear)</span>
            </button>
          </div>
        )}

        {/* Tab: Flight */}
        {activeTab === 'flight' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                const next = setLocalFlying(!isFlying)
                flash(next ? 'เปิดโหมดบินแล้ว!' : 'ปิดโหมดบิน กำลังลงจอดพื้น')
              }}
              style={{
                height: 42,
                borderRadius: 12,
                border: isFlying
                  ? '1px solid rgba(248, 113, 113, 0.55)'
                  : '1px solid rgba(56, 189, 248, 0.55)',
                background: isFlying
                  ? 'rgba(239, 68, 68, 0.24)'
                  : 'rgba(14, 165, 233, 0.26)',
                color: isFlying ? '#fecaca' : '#bae6fd',
                fontSize: 13.5,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                cursor: 'pointer',
              }}
            >
              <Feather size={16} />
              <span>{isFlying ? 'ปิดโหมดบินตัวเอง (/fly off)' : 'เปิดโหมดบินตัวเอง (/fly)'}</span>
            </button>

            {/* Grant / Revoke Flight for another player by name */}
            <div
              style={{
                padding: '10px 11px',
                borderRadius: 12,
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: '#bae6fd' }}>
                ให้สิทธิ์บิน / ยกเลิกบินผู้เล่นอื่น
              </div>
              <input
                type="text"
                value={flyTargetName}
                onChange={(e) => setFlyTargetName(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                onKeyUp={(e) => e.stopPropagation()}
                placeholder="พิมพ์ชื่อผู้เล่นในห้อง..."
                aria-label="ชื่อผู้เล่นที่จะให้บิน"
                className="text-base"
                style={{
                  width: '100%',
                  padding: '7px 10px',
                  borderRadius: 10,
                  border: '1px solid rgba(255, 255, 255, 0.18)',
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#f8fafc',
                  fontSize: 16,
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    const res = ownerSetPlayerFlight(flyTargetName, true)
                    flash(res.message)
                  }}
                  style={{
                    height: 34,
                    borderRadius: 10,
                    border: '1px solid rgba(56, 189, 248, 0.5)',
                    background: 'rgba(14, 165, 233, 0.28)',
                    color: '#e0f2fe',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  ให้บิน
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    const res = ownerSetPlayerFlight(flyTargetName, false)
                    flash(res.message)
                  }}
                  style={{
                    height: 34,
                    borderRadius: 10,
                    border: '1px solid rgba(248, 113, 113, 0.5)',
                    background: 'rgba(239, 68, 68, 0.22)',
                    color: '#fecaca',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  ยกเลิกบิน
                </button>
              </div>

              {/* Online players quick-select list */}
              {remotePlayersMap.size > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 2 }}>
                  <div style={{ fontSize: 11, color: 'rgba(203, 213, 225, 0.72)' }}>
                    ผู้เล่นออนไลน์ในห้อง (แตะเลือกหรือสลับสิทธิ์บิน):
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5,
                      maxHeight: 132,
                      overflowY: 'auto',
                    }}
                  >
                    {Array.from(remotePlayersMap.values()).map((peer) => {
                      const peerHasFly = Boolean(peer.flightGrantedByOwner || peer.isFlying)
                      const label = peer.name || peer.identity
                      return (
                        <div
                          key={peer.identity}
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation()
                            setFlyTargetName(label)
                          }}
                          style={{
                            padding: '6px 8px',
                            borderRadius: 9,
                            background: 'rgba(255, 255, 255, 0.06)',
                            border: peerHasFly
                              ? '1px solid rgba(56, 189, 248, 0.45)'
                              : '1px solid rgba(255, 255, 255, 0.08)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: 12,
                                fontWeight: 700,
                                color: '#f8fafc',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {label}
                            </div>
                            {peerHasFly && (
                              <div style={{ fontSize: 10, color: '#7dd3fc' }}>ได้รับสิทธิ์บิน</div>
                            )}
                          </div>
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation()
                              setFlyTargetName(label)
                              const res = ownerSetPlayerFlight(peer.identity, !peerHasFly)
                              flash(res.message)
                            }}
                            style={{
                              height: 26,
                              padding: '0 10px',
                              borderRadius: 999,
                              border: peerHasFly
                                ? '1px solid rgba(248, 113, 113, 0.5)'
                                : '1px solid rgba(56, 189, 248, 0.5)',
                              background: peerHasFly
                                ? 'rgba(239, 68, 68, 0.25)'
                                : 'rgba(14, 165, 233, 0.28)',
                              color: peerHasFly ? '#fecaca' : '#e0f2fe',
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                              flexShrink: 0,
                            }}
                          >
                            {peerHasFly ? 'ยกเลิกบิน' : 'ให้บิน'}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                fontSize: 12,
                lineHeight: 1.55,
                color: 'rgba(226, 232, 240, 0.84)',
              }}
            >
              <div>• <strong>PC:</strong> กด <code>Space</code> ลอยขึ้น • <code>C</code> หรือ <code>Q</code> ลดระดับ • <code>Shift</code> บินเร็ว</div>
              <div>• <strong>มือถือ / iPad:</strong> ใช้จอยซ้ายบิน + ปุ่ม <strong>▲ / ▼</strong> ทางขวาจอ</div>
            </div>
          </div>
        )}

        {/* Tab: Money */}
        {activeTab === 'money' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {MONEY_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    const next = ownerAddMoney(amt)
                    if (next !== null) flash(`+${amt.toLocaleString()} ฿ (รวม ${next.toLocaleString()} ฿)`)
                  }}
                  style={{
                    height: 36,
                    borderRadius: 10,
                    border: '1px solid rgba(251, 191, 36, 0.4)',
                    background: 'rgba(251, 191, 36, 0.16)',
                    color: '#fde68a',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  +{amt.toLocaleString()} ฿
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="number"
                inputMode="numeric"
                value={moneyInput}
                onChange={(e) => setMoneyInput(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                onKeyUp={(e) => e.stopPropagation()}
                aria-label="จำนวนเงิน"
                placeholder="จำนวนเงิน"
                className="text-base"
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '7px 10px',
                  borderRadius: 10,
                  border: '1px solid rgba(255, 255, 255, 0.18)',
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#f8fafc',
                  fontSize: 16,
                  outline: 'none',
                }}
              />
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation()
                  const val = Number(moneyInput)
                  if (!Number.isFinite(val) || val === 0) return
                  const next = ownerAddMoney(val)
                  if (next !== null) flash(`เพิ่มเงินแล้ว (รวม ${next.toLocaleString()} ฿)`)
                }}
                style={{
                  padding: '0 12px',
                  borderRadius: 10,
                  border: 'none',
                  background: '#10b981',
                  color: '#ffffff',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                เพิ่ม
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation()
                  const val = Number(moneyInput)
                  if (!Number.isFinite(val) || val < 0) return
                  const next = ownerSetMoney(val)
                  if (next !== null) flash(`ตั้งค่าเงินเป็น ${next.toLocaleString()} ฿`)
                }}
                style={{
                  padding: '0 12px',
                  borderRadius: 10,
                  border: '1px solid rgba(56, 189, 248, 0.45)',
                  background: 'rgba(2, 132, 199, 0.25)',
                  color: '#bae6fd',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                ตั้งค่า
              </button>
            </div>
          </div>
        )}

        {/* Tab: System */}
        {activeTab === 'system' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                pushLocalSystemChat(
                  'คำสั่งลับ: /fly [on|off], /money <จำนวน> (หรือ /money set <จำนวน>), /spawn doraemon|chiikawa|elephant|baby-elephant|snowman|xmas-tree|giant-fish|phra-phirun [0.25-1.8], /clear, /owner off',
                )
                flash('ส่งรายการคำสั่งทั้งหมดลงช่องแชทแล้ว')
              }}
              style={{
                height: 36,
                borderRadius: 10,
                border: '1px solid rgba(255, 255, 255, 0.16)',
                background: 'rgba(255, 255, 255, 0.08)',
                color: '#f1f5f9',
                fontSize: 12.5,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <HelpCircle size={14} />
              <span>แสดงคำสั่งทั้งหมดในแชท (/help)</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                setOwnerPanelOpen(false)
                ownerTurnOff()
                pushLocalSystemChat('ปิดโหมดเจ้าของเกมเรียบร้อย')
              }}
              style={{
                height: 36,
                borderRadius: 10,
                border: '1px solid rgba(248, 113, 113, 0.45)',
                background: 'rgba(239, 68, 68, 0.2)',
                color: '#fecaca',
                fontSize: 12.5,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <Power size={14} />
              <span>ปิดโหมดเจ้าของเกม (/owner off)</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/** Compact on-screen vertical altitude buttons shown while Owner or a granted player can fly */
export function FlightControlsHud() {
  const { isPhotoMode } = useAppSettings()
  const { canFly, isFlying, flightGrantedByOwner } = useOwnerLiveState()

  useEffect(() => {
    if (!canFly || !isFlying) {
      setVirtualFlyInput(0)
    }
    return () => setVirtualFlyInput(0)
  }, [canFly, isFlying])

  if (!canFly || isPhotoMode) return null
  if (!isFlying && !flightGrantedByOwner) return null

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        right: 14,
        bottom: 92,
        zIndex: 120,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 7,
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      {isFlying ? (
        <>
          <button
            type="button"
            aria-label="บินขึ้น"
            onPointerDown={(e) => {
              e.stopPropagation()
              setVirtualFlyInput(1)
            }}
            onPointerUp={(e) => {
              e.stopPropagation()
              setVirtualFlyInput(0)
            }}
            onPointerLeave={() => setVirtualFlyInput(0)}
            onPointerCancel={() => setVirtualFlyInput(0)}
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              border: '1px solid rgba(56, 189, 248, 0.55)',
              background: 'rgba(15, 23, 42, 0.72)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              color: '#bae6fd',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              touchAction: 'none',
            }}
          >
            <ArrowUp size={18} />
          </button>

          <button
            type="button"
            aria-label="บินลง"
            onPointerDown={(e) => {
              e.stopPropagation()
              setVirtualFlyInput(-1)
            }}
            onPointerUp={(e) => {
              e.stopPropagation()
              setVirtualFlyInput(0)
            }}
            onPointerLeave={() => setVirtualFlyInput(0)}
            onPointerCancel={() => setVirtualFlyInput(0)}
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              border: '1px solid rgba(56, 189, 248, 0.55)',
              background: 'rgba(15, 23, 42, 0.72)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              color: '#bae6fd',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              touchAction: 'none',
            }}
          >
            <ArrowDown size={18} />
          </button>

          <button
            type="button"
            aria-label="ลงจอด"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              setLocalFlying(false)
            }}
            style={{
              height: 28,
              padding: '0 10px',
              borderRadius: 999,
              border: '1px solid rgba(248, 113, 113, 0.55)',
              background: 'rgba(15, 23, 42, 0.78)',
              color: '#fecaca',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            ลงจอด
          </button>
        </>
      ) : (
        <button
          type="button"
          aria-label="เปิดบินต่อ"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            setLocalFlying(true)
          }}
          style={{
            height: 32,
            padding: '0 12px',
            borderRadius: 999,
            border: '1px solid rgba(56, 189, 248, 0.55)',
            background: 'rgba(15, 23, 42, 0.8)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            color: '#bae6fd',
            fontSize: 11.5,
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          <Feather size={13} />
          <span>บินต่อ</span>
        </button>
      )}
    </div>
  )
}
