import { useEffect, useState } from 'react'
import { Backpack, Coins, Fish, ShoppingBag, Sparkles, Trash2, X } from 'lucide-react'
import {
  INVENTORY_MAX_SLOTS,
  RARITY_META,
  ROD_COLOR_OPTIONS,
  clearLastCatch,
  deleteInventoryItem,
  economyState,
  getGiftDef,
  isFishItemId,
  sellAllFish,
  sellInventoryItem,
  setFishShopOpen,
  setInventoryOpen,
  setRodColor,
  subscribeEconomy,
  toggleHoldItem,
  toggleHoldRod,
  type EconomyState,
} from '../hooks/useGameEconomy'
import { isNearPondEdge, triggerFishingAction } from './FishingWorld'
import {
  isSecretItemId,
  localPlayerState,
  subscribeLocalUi,
  triggerLocalShowOff,
} from '../hooks/usePlayerSync'
import { useAppSettings } from '../hooks/useAppSettings'

function useEconomySnapshot(): EconomyState {
  const [, setTick] = useState(0)
  useEffect(() => {
    return subscribeEconomy(() => setTick((t) => t + 1))
  }, [])
  return economyState
}

export function MoneyBadge() {
  const eco = useEconomySnapshot()
  return (
    <div
      title="เงินของคุณ"
      style={{
        height: 24,
        padding: '0 9px',
        borderRadius: 999,
        border: '1px solid rgba(251, 191, 36, 0.35)',
        background: 'rgba(15, 23, 42, 0.48)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        color: '#fde68a',
        fontSize: 11,
        fontWeight: 700,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.14)',
        whiteSpace: 'nowrap',
        flexShrink: 0,
      }}
    >
      <Coins size={12} />
      <span>{eco.money.toLocaleString()} ฿</span>
    </div>
  )
}

export function InventoryButton() {
  const eco = useEconomySnapshot()
  const totalItems = eco.inventory.reduce((sum, i) => sum + i.quantity, 0)
  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        setInventoryOpen(!eco.inventoryOpen)
      }}
      aria-label="กระเป๋า"
      title="กระเป๋า"
      className={`hud-icon-btn${eco.inventoryOpen ? ' active' : ''}`}
    >
      <Backpack size={15} />
      {totalItems > 0 && (
        <span
          style={{
            position: 'absolute',
            top: -3,
            right: -3,
            minWidth: 15,
            height: 15,
            padding: '0 4px',
            borderRadius: 999,
            background: 'rgba(52, 168, 130, 0.95)',
            color: '#fff',
            fontSize: 9.5,
            fontWeight: 800,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '1px solid rgba(15, 23, 42, 0.5)',
          }}
        >
          {totalItems > 99 ? '99' : totalItems}
        </span>
      )}
    </button>
  )
}

export function FishingActionButton() {
  const eco = useEconomySnapshot()
  const [nearPond, setNearPond] = useState(false)

  useEffect(() => {
    const id = window.setInterval(() => {
      setNearPond(isNearPondEdge(localPlayerState.x, localPlayerState.z))
    }, 220)
    return () => window.clearInterval(id)
  }, [])

  if (!eco.hasFishingRod || !eco.isHoldingRod || (!nearPond && eco.fishingStatus !== 'casting')) {
    return null
  }

  const isCasting = eco.fishingStatus === 'casting'

  return (
    <button
      type="button"
      onClick={() => triggerFishingAction()}
      style={{
        position: 'fixed',
        bottom: 72,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 90,
        height: 40,
        padding: '0 18px',
        borderRadius: 999,
        border: isCasting ? '1.5px solid #ef4444' : '1.5px solid #0284c7',
        background: isCasting ? 'rgba(254, 242, 242, 0.96)' : 'rgba(224, 242, 254, 0.96)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        color: isCasting ? '#b91c1c' : '#0369a1',
        fontSize: 13.5,
        fontWeight: 800,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        cursor: 'pointer',
        boxShadow: '0 8px 24px rgba(2, 132, 199, 0.22)',
      }}
    >
      <span>{isCasting ? '⏳ กำลังรอปลา... (แตะเพื่อยกเลิก)' : '🎣 ตกปลา (F)'}</span>
    </button>
  )
}

export function FishShowOffButton() {
  const eco = useEconomySnapshot()
  const { isPhotoMode } = useAppSettings()
  const [localHeldId, setLocalHeldId] = useState<string | null>(
    localPlayerState.heldItemId ?? null,
  )

  useEffect(() => {
    return subscribeLocalUi(() => {
      setLocalHeldId(localPlayerState.heldItemId ?? null)
    })
  }, [])

  const holdingFish = !eco.isHoldingRod && isFishItemId(eco.heldItemId)
  const holdingSecret = !localPlayerState.isHoldingRod && isSecretItemId(localHeldId)
  const canShowOff = holdingFish || holdingSecret

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.code === 'KeyG' && canShowOff && !isPhotoMode) {
        e.preventDefault()
        triggerLocalShowOff()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [canShowOff, isPhotoMode])

  if (!canShowOff || isPhotoMode) return null

  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        triggerLocalShowOff()
      }}
      style={{
        position: 'fixed',
        bottom: 72,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 92,
        height: 40,
        padding: '0 18px',
        borderRadius: 999,
        border: '1.5px solid #f59e0b',
        background: 'rgba(255, 251, 235, 0.96)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        color: '#b45309',
        fontSize: 13.5,
        fontWeight: 800,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        cursor: 'pointer',
        boxShadow: '0 8px 24px rgba(245, 158, 11, 0.24)',
      }}
    >
      <Sparkles size={16} />
      <span>{holdingSecret ? 'โชว์ของ (G)' : 'โชว์ปลา (G)'}</span>
    </button>
  )
}

export function CatchToast() {
  const eco = useEconomySnapshot()
  const caught = eco.lastCatch

  useEffect(() => {
    if (!caught) return
    const id = window.setTimeout(() => clearLastCatch(), 3600)
    return () => window.clearTimeout(id)
  }, [caught])

  if (!caught) return null
  const meta = RARITY_META[caught.item.rarity]

  return (
    <div
      onClick={() => clearLastCatch()}
      style={{
        position: 'fixed',
        top: 68,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 950,
        padding: '10px 16px',
        borderRadius: 16,
        background: 'rgba(255, 252, 248, 0.97)',
        border: `2px solid ${meta.border}`,
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.18)',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        cursor: 'pointer',
        minWidth: 220,
      }}
    >
      <span style={{ fontSize: 30, lineHeight: 1 }}>{caught.item.icon}</span>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <strong style={{ fontSize: 14, color: '#1f2937' }}>{caught.item.name}</strong>
          <span
            style={{
              fontSize: 10,
              fontWeight: 800,
              padding: '1px 6px',
              borderRadius: 999,
              background: meta.bg,
              color: meta.color,
              border: `1px solid ${meta.border}`,
            }}
          >
            {meta.label}
          </span>
        </div>
        <div style={{ fontSize: 12, color: '#4b5563', marginTop: 2 }}>
          น้ำหนัก <strong>{caught.weight} กก.</strong> • ขายได้{' '}
          <strong style={{ color: '#059669' }}>{caught.item.price} ฿</strong>
        </div>
      </div>
    </div>
  )
}

type InventoryTab = 'fish' | 'gift' | 'tools'

export function InventoryModal() {
  const eco = useEconomySnapshot()
  const [activeTab, setActiveTab] = useState<InventoryTab>('fish')
  const [deleteMode, setDeleteMode] = useState(false)
  const [rodSelected, setRodSelected] = useState(false)

  useEffect(() => {
    if (eco.inventoryOpen) {
      setActiveTab('fish')
      setDeleteMode(false)
      setRodSelected(false)
    } else {
      setDeleteMode(false)
      setRodSelected(false)
    }
  }, [eco.inventoryOpen])

  if (!eco.inventoryOpen) return null

  const isGiftEntry = (item: EconomyState['inventory'][number]) =>
    item.category === 'gift' || Boolean(getGiftDef(item.id))

  const fishList = eco.inventory.filter((item) => !isGiftEntry(item))
  const giftList = eco.inventory.filter((item) => isGiftEntry(item))
  const toolCount = eco.hasFishingRod ? 1 : 0

  const tabs: Array<{ id: InventoryTab; label: string; count: number }> = [
    { id: 'fish', label: 'ปลา', count: fishList.length },
    { id: 'gift', label: 'ของขวัญ', count: giftList.length },
    { id: 'tools', label: 'อุปกรณ์', count: toolCount },
  ]

  const renderItemList = (list: EconomyState['inventory'], emptyTitle: string, emptyHint: string) => {
    if (list.length === 0) {
      return (
        <div
          style={{
            padding: '26px 16px',
            textAlign: 'center',
            color: '#6b7280',
            fontSize: 13,
            background: '#f8fafc',
            borderRadius: 14,
            border: '1px dashed #cbd5e1',
          }}
        >
          <Fish size={26} style={{ opacity: 0.4, marginBottom: 6 }} />
          <div>{emptyTitle}</div>
          <div style={{ fontSize: 11.5, marginTop: 2 }}>{emptyHint}</div>
        </div>
      )
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {list.map((item) => {
          const giftDef = getGiftDef(item.id)
          const isGift = isGiftEntry(item)
          const isSpecial = Boolean(giftDef?.isSpecial)
          const isFish = !isGift && isFishItemId(item.id)
          const canHold = isGift || isFish
          const isHeld = canHold && eco.heldItemId === item.id
          const meta = RARITY_META[item.rarity]
          return (
            <div
              key={item.id}
              style={{
                padding: '9px 12px',
                borderRadius: 12,
                background: isHeld ? (isGift ? '#fdf2f8' : '#ecfdf5') : '#ffffff',
                border: `1.5px solid ${isSpecial ? '#f59e0b' : isGift ? '#f472b6' : meta.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 24 }}>{item.icon}</span>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>{item.name}</span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        padding: '1px 6px',
                        borderRadius: 999,
                        background: isSpecial ? '#fef3c7' : isGift ? '#fce7f3' : meta.bg,
                        color: isSpecial ? '#b45309' : isGift ? '#be185d' : meta.color,
                      }}
                    >
                      {isSpecial ? 'ของพิเศษ' : isGift ? 'ของขวัญ' : meta.label}
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: '#6b7280' }}>
                    จำนวน x{item.quantity}
                    {!isGift && (
                      <>
                        {' '}• ราคาตัวละ{' '}
                        <strong style={{ color: '#059669' }}>{item.price} ฿</strong>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {deleteMode ? (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    deleteInventoryItem(item.id)
                  }}
                  aria-label={`ลบ ${item.name}`}
                  style={{
                    padding: '5px 11px',
                    borderRadius: 999,
                    border: '1px solid #ef4444',
                    background: '#fef2f2',
                    color: '#dc2626',
                    fontSize: 11.5,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Trash2 size={12} />
                  <span>ลบ</span>
                </button>
              ) : (
                canHold && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleHoldItem(item.id)
                    }}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 999,
                      border: `1px solid ${isGift ? '#ec4899' : '#059669'}`,
                      background: isHeld ? (isGift ? '#ec4899' : '#059669') : '#ffffff',
                      color: isHeld ? '#ffffff' : isGift ? '#be185d' : '#047857',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {isHeld ? 'เก็บ' : 'ถือ'}
                  </button>
                )
              )}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(15, 23, 42, 0.36)',
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        setInventoryOpen(false)
      }}
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(420px, calc(100vw - 24px))',
          maxHeight: '82dvh',
          overflowY: 'auto',
          padding: 18,
          borderRadius: 20,
          background: 'rgba(255, 252, 248, 0.97)',
          border: '1.5px solid rgba(16, 185, 129, 0.4)',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.22)',
          color: '#1f2937',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#065f46' }}>
              🎒 กระเป๋าเป้ / Inventory
            </div>
            <div style={{ fontSize: 11.5, color: '#6b7280', fontWeight: 600 }}>
              ช่องเก็บของ {eco.inventory.length}/{INVENTORY_MAX_SLOTS} • เงิน {eco.money.toLocaleString()} ฿
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {activeTab !== 'tools' && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation()
                  setDeleteMode((prev) => !prev)
                }}
                style={{
                  height: 28,
                  padding: '0 10px',
                  borderRadius: 999,
                  border: deleteMode ? '1px solid #dc2626' : '1px solid rgba(239, 68, 68, 0.35)',
                  background: deleteMode ? '#dc2626' : '#fef2f2',
                  color: deleteMode ? '#ffffff' : '#b91c1c',
                  fontSize: 11,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                <Trash2 size={12} />
                <span>{deleteMode ? 'เสร็จสิ้น' : 'ลบไอเทม'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setInventoryOpen(false)}
              aria-label="ปิด"
              style={{
                width: 30,
                height: 30,
                borderRadius: '50%',
                border: 'none',
                background: 'rgba(0,0,0,0.07)',
                color: '#374151',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Category Tabs: ปลา / ของขวัญ / อุปกรณ์ */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 5,
            padding: 4,
            borderRadius: 12,
            background: 'rgba(16, 185, 129, 0.1)',
            marginBottom: 12,
          }}
        >
          {tabs.map((tab) => {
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
                  height: 30,
                  borderRadius: 9,
                  border: 'none',
                  background: active ? '#059669' : 'transparent',
                  color: active ? '#ffffff' : '#065f46',
                  fontSize: 12,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  cursor: 'pointer',
                }}
              >
                <span>{tab.label}</span>
                <span
                  style={{
                    minWidth: 18,
                    height: 18,
                    padding: '0 5px',
                    borderRadius: 999,
                    background: active ? 'rgba(255,255,255,0.22)' : 'rgba(5, 150, 105, 0.14)',
                    color: active ? '#ffffff' : '#047857',
                    fontSize: 10.5,
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Tab Content */}
        {activeTab === 'fish' &&
          renderItemList(
            fishList,
            'ยังไม่มีปลาในกระเป๋า',
            'ลองหยิบเบ็ดแล้วไปตกปลาที่สระพระพิรุณดูนะ!',
          )}

        {activeTab === 'gift' &&
          renderItemList(
            giftList,
            'ยังไม่มีของขวัญในกระเป๋า',
            'แวะซื้อดอกไม้หรือตุ๊กตาหมีได้ที่ร้านดอกไม้ & ตุ๊กตา!',
          )}

        {activeTab === 'tools' && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              if (eco.hasFishingRod) setRodSelected((prev) => !prev)
            }}
            style={{
              padding: '10px 12px',
              borderRadius: 14,
              background: eco.hasFishingRod ? '#ecfdf5' : '#f8fafc',
              border: `1.5px solid ${eco.hasFishingRod ? '#6ee7b7' : '#e2e8f0'}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              cursor: eco.hasFishingRod ? 'pointer' : 'default',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 22 }}>🎣</span>
                <div>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: '#065f46',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <span>เบ็ดตกปลา</span>
                    {eco.hasFishingRod && (
                      <span
                        title="สีคันเบ็ดปัจจุบัน"
                        style={{
                          width: 11,
                          height: 11,
                          borderRadius: '50%',
                          background: eco.rodColor,
                          border: '1px solid rgba(15, 23, 42, 0.25)',
                          display: 'inline-block',
                        }}
                      />
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: '#6b7280' }}>
                    {eco.hasFishingRod
                      ? eco.isHoldingRod
                        ? 'กำลังถืออยู่ • แตะการ์ดเพื่อเปลี่ยนสีคันเบ็ด'
                        : 'เก็บอยู่ในกระเป๋า • แตะการ์ดเพื่อเปลี่ยนสีคันเบ็ด'
                      : 'ไปหยิบฟรีได้ที่จุดตกปลาริมสระ'}
                  </div>
                </div>
              </div>
              {eco.hasFishingRod && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleHoldRod()
                  }}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 999,
                    border: '1px solid #059669',
                    background: eco.isHoldingRod ? '#059669' : '#ffffff',
                    color: eco.isHoldingRod ? '#ffffff' : '#059669',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {eco.isHoldingRod ? 'เก็บเบ็ด' : 'ถือเบ็ด'}
                </button>
              )}
            </div>

            {eco.hasFishingRod && rodSelected && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                style={{
                  paddingTop: 8,
                  borderTop: '1px solid rgba(5, 150, 105, 0.2)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 700, color: '#065f46' }}>
                  เลือกสีคันเบ็ด
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {ROD_COLOR_OPTIONS.map((opt) => {
                    const active = eco.rodColor.toLowerCase() === opt.color.toLowerCase()
                    return (
                      <button
                        key={opt.color}
                        type="button"
                        aria-label={`เปลี่ยนสีคันเบ็ดเป็น ${opt.label}`}
                        title={opt.label}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation()
                          setRodColor(opt.color)
                        }}
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: '50%',
                          background: opt.color,
                          border: active
                            ? '2.5px solid #0f172a'
                            : '1.5px solid rgba(15, 23, 42, 0.2)',
                          boxShadow: active
                            ? '0 0 0 2px #ffffff, 0 0 0 4px #059669'
                            : 'none',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      />
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function FishShopModal() {
  const eco = useEconomySnapshot()
  const [notice, setNotice] = useState<string | null>(null)

  if (!eco.fishShopOpen) return null

  const fishItems = eco.inventory.filter(
    (item) => item.category !== 'gift' && !getGiftDef(item.id),
  )
  const totalValue = fishItems.reduce((sum, item) => sum + item.price * item.quantity, 0)

  const handleSellOne = (itemId: string, name: string) => {
    const earned = sellInventoryItem(itemId, 1)
    if (earned > 0) setNotice(`ขาย ${name} ได้รับ +${earned.toLocaleString()} ฿`)
  }

  const handleSellAll = () => {
    const earned = sellAllFish()
    if (earned > 0) setNotice(`ขายปลาทั้งหมดได้รับ +${earned.toLocaleString()} ฿!`)
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(15, 23, 42, 0.36)',
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={() => setFishShopOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(430px, calc(100vw - 24px))',
          maxHeight: '84dvh',
          overflowY: 'auto',
          padding: 18,
          borderRadius: 20,
          background: 'rgba(255, 252, 248, 0.97)',
          border: '1.5px solid rgba(2, 132, 199, 0.45)',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.22)',
          color: '#1f2937',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <span
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                background: '#e0f2fe',
                color: '#0284c7',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShoppingBag size={18} />
            </span>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#0369a1' }}>ร้านค้าขายปลา</div>
              <div style={{ fontSize: 11.5, color: '#6b7280', fontWeight: 600 }}>
                เงินของคุณ: {eco.money.toLocaleString()} ฿
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFishShopOpen(false)}
            aria-label="ปิด"
            style={{
              width: 30,
              height: 30,
              borderRadius: '50%',
              border: 'none',
              background: 'rgba(0,0,0,0.07)',
              color: '#374151',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {notice && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 10,
              background: '#ecfdf5',
              border: '1px solid #6ee7b7',
              color: '#047857',
              fontSize: 12.5,
              fontWeight: 700,
              marginBottom: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Coins size={15} />
            <span>{notice}</span>
          </div>
        )}

        {fishItems.length === 0 ? (
          <div
            style={{
              padding: '28px 16px',
              textAlign: 'center',
              color: '#6b7280',
              fontSize: 13,
              background: '#f8fafc',
              borderRadius: 14,
              border: '1px dashed #cbd5e1',
            }}
          >
            ไม่มีปลาให้ขายในกระเป๋าตอนนี้
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
              {fishItems.map((item) => {
                const meta = RARITY_META[item.rarity]
                return (
                  <div
                    key={item.id}
                    style={{
                      padding: '9px 12px',
                      borderRadius: 12,
                      background: '#ffffff',
                      border: `1.5px solid ${meta.border}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: 24 }}>{item.icon}</span>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700 }}>
                          {item.name} <span style={{ color: '#6b7280', fontWeight: 600 }}>x{item.quantity}</span>
                        </div>
                        <div style={{ fontSize: 11.5, color: '#059669', fontWeight: 700 }}>
                          {item.price} ฿ / ตัว
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSellOne(item.id, item.name)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 999,
                        border: 'none',
                        background: '#059669',
                        color: '#ffffff',
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      ขาย 1 ตัว (+{item.price} ฿)
                    </button>
                  </div>
                )
              })}
            </div>

            <button
              type="button"
              onClick={handleSellAll}
              style={{
                width: '100%',
                padding: '11px 16px',
                borderRadius: 12,
                border: 'none',
                background: '#0284c7',
                color: '#ffffff',
                fontSize: 14,
                fontWeight: 800,
                cursor: 'pointer',
                boxShadow: '0 6px 16px rgba(2, 132, 199, 0.25)',
              }}
            >
              ขายปลาทั้งหมด (+{totalValue.toLocaleString()} ฿)
            </button>
          </>
        )}
      </div>
    </div>
  )
}
