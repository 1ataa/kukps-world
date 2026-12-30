import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Gift, Heart, X } from 'lucide-react'
import type * as THREE from 'three'
import {
  getLocalIdentity,
  localPlayerState,
  remotePlayersMap,
  sendGiftGivePacket,
  setLocalHeldItemId,
  subscribeGiftGive,
} from '../hooks/usePlayerSync'
import {
  GIFT_CATALOG,
  buyGiftItem,
  clearGiftNotice,
  consumeGiftForGiving,
  economyState,
  getGiftDef,
  receiveGiftItem,
  setGiftShopOpen,
  showGiftNotice,
  subscribeEconomy,
} from '../hooks/useGameEconomy'
import { useAppSettings } from '../hooks/useAppSettings'

// Placed to the left of Fish Shop ([-10.8, 0, 18.2]) along the same left trail, clear of trees & XO tables
export const GIFT_SHOP_POS: [number, number, number] = [-11.5, 0, 23.4]

export function isBlockedByGiftShop(x: number, z: number): boolean {
  return Math.abs(x - GIFT_SHOP_POS[0]) < 1.5 && Math.abs(z - GIFT_SHOP_POS[2]) < 1.9
}

export function GiftShopScene() {
  const { isPhotoMode, timeOfDay } = useAppSettings()
  const isLit = timeOfDay !== 'day'
  const vendorRef = useRef<THREE.Group>(null)
  const [near, setNear] = useState(false)
  const nearRef = useRef(false)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (vendorRef.current) {
      vendorRef.current.rotation.z = Math.sin(t * 1.3 + 0.7) * 0.03
      vendorRef.current.position.y = Math.sin(t * 2.1) * 0.02
    }
    const d = Math.hypot(localPlayerState.x - GIFT_SHOP_POS[0], localPlayerState.z - GIFT_SHOP_POS[2])
    const isClose = d < 3.6
    if (isClose !== nearRef.current) {
      nearRef.current = isClose
      setNear(isClose)
    }
  })

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.defaultPrevented) return
      if (e.code === 'KeyE' && nearRef.current) {
        e.preventDefault()
        setGiftShopOpen(!economyState.giftShopOpen)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <group
      position={GIFT_SHOP_POS}
      rotation={[0, Math.PI / 2, 0]}
      onClick={(e) => {
        e.stopPropagation()
        setGiftShopOpen(true)
      }}
    >
      {/* Warm emissive shop lanterns */}
      {[-1.35, 1.35].map((lx) => (
        <mesh key={lx} position={[lx, 2.48, 0.92]}>
          <octahedronGeometry args={[0.15, 0]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#fbbf24"
            emissiveIntensity={isLit ? 1.7 : 0.35}
            roughness={0.3}
          />
        </mesh>
      ))}

      {/* Wooden pastel counter */}
      <mesh position={[0, 0.5, 0.42]} castShadow receiveShadow>
        <boxGeometry args={[3.0, 1.0, 0.95]} />
        <meshStandardMaterial color="#e7b89c" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0, 1.02, 0.42]} castShadow receiveShadow>
        <boxGeometry args={[3.2, 0.12, 1.12]} />
        <meshStandardMaterial color="#fff5eb" roughness={0.85} flatShading />
      </mesh>

      {/* Corner posts */}
      {[
        [-1.4, 1.45, 0.84],
        [1.4, 1.45, 0.84],
        [-1.4, 1.45, -0.84],
        [1.4, 1.45, -0.84],
      ].map(([px, py, pz], idx) => (
        <mesh key={idx} position={[px, py, pz]} castShadow>
          <boxGeometry args={[0.13, 2.9, 0.13]} />
          <meshStandardMaterial color="#9c6f52" roughness={0.9} flatShading />
        </mesh>
      ))}

      {/* Pink & cream striped Ghibli awning */}
      {[-1.25, -0.75, -0.25, 0.25, 0.75, 1.25].map((sx, idx) => (
        <mesh
          key={sx}
          position={[sx, 2.88, 0.06]}
          rotation={[0.24, 0, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[0.51, 0.13, 2.25]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? '#f472b6' : '#fffbf5'}
            roughness={0.82}
            flatShading
          />
        </mesh>
      ))}

      {/* Display Flower Pots on left/center counter */}
      {[
        { x: -1.02, flower: '#ef4444' },
        { x: -0.48, flower: '#facc15' },
        { x: 0.05, flower: '#ec4899' },
      ].map((p, idx) => (
        <group key={idx} position={[p.x, 1.08, 0.44]}>
          <mesh position={[0, 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.13, 0.24, 7]} />
            <meshStandardMaterial color="#d97757" roughness={0.88} flatShading />
          </mesh>
          <mesh position={[0, 0.28, 0]}>
            <dodecahedronGeometry args={[0.17, 0]} />
            <meshStandardMaterial color="#22c55e" roughness={0.85} flatShading />
          </mesh>
          <mesh position={[0, 0.4, 0]}>
            <dodecahedronGeometry args={[0.15, 0]} />
            <meshStandardMaterial color={p.flower} roughness={0.7} flatShading />
          </mesh>
        </group>
      ))}

      {/* Display Mini Teddy Bears on right counter */}
      {[
        { x: 0.68, color: '#a16236' },
        { x: 1.12, color: '#f9a8d4' },
      ].map((b, idx) => (
        <group key={idx} position={[b.x, 1.08, 0.44]}>
          <mesh position={[0, 0.15, 0]} castShadow>
            <dodecahedronGeometry args={[0.16, 0]} />
            <meshStandardMaterial color={b.color} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0, 0.34, 0]} castShadow>
            <dodecahedronGeometry args={[0.13, 0]} />
            <meshStandardMaterial color={b.color} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[-0.1, 0.45, 0]}>
            <sphereGeometry args={[0.05, 6, 6]} />
            <meshStandardMaterial color={b.color} roughness={0.9} />
          </mesh>
          <mesh position={[0.1, 0.45, 0]}>
            <sphereGeometry args={[0.05, 6, 6]} />
            <meshStandardMaterial color={b.color} roughness={0.9} />
          </mesh>
        </group>
      ))}

      {/* NPC Shopkeeper */}
      <group ref={vendorRef} position={[0, 0, -0.34]}>
        <mesh position={[0, 0.96, 0]} castShadow>
          <boxGeometry args={[0.64, 0.7, 0.4]} />
          <meshStandardMaterial color="#f472b6" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, 0.9, 0.21]}>
          <boxGeometry args={[0.46, 0.56, 0.04]} />
          <meshStandardMaterial color="#fffcf7" roughness={0.88} flatShading />
        </mesh>
        <mesh position={[0, 1.62, 0]} castShadow>
          <boxGeometry args={[0.56, 0.54, 0.54]} />
          <meshStandardMaterial color="#ffdfc4" roughness={0.82} flatShading />
        </mesh>
        <mesh position={[0, 1.88, -0.02]} castShadow>
          <boxGeometry args={[0.62, 0.22, 0.62]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.9} flatShading />
        </mesh>
        <mesh position={[0, 2.06, -0.14]} castShadow>
          <dodecahedronGeometry args={[0.16, 0]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.9} flatShading />
        </mesh>
        <mesh position={[-0.12, 1.62, 0.28]}>
          <boxGeometry args={[0.06, 0.08, 0.03]} />
          <meshStandardMaterial color="#2f2622" />
        </mesh>
        <mesh position={[0.12, 1.62, 0.28]}>
          <boxGeometry args={[0.06, 0.08, 0.03]} />
          <meshStandardMaterial color="#2f2622" />
        </mesh>
      </group>

      {/* Sign board */}
      <mesh position={[0, 3.26, 0.9]} castShadow>
        <boxGeometry args={[2.25, 0.48, 0.12]} />
        <meshStandardMaterial color="#ec4899" roughness={0.8} flatShading />
      </mesh>
      <mesh position={[0, 3.26, 0.94]}>
        <boxGeometry args={[2.08, 0.35, 0.08]} />
        <meshStandardMaterial color="#fffcf7" roughness={0.9} flatShading />
      </mesh>

      {!isPhotoMode && (
        <Html
          position={[0, 3.82, 0.9]}
          center
          distanceFactor={11}
          occlude={false}
          zIndexRange={[80, 0]}
          style={{ pointerEvents: 'auto', userSelect: 'none', WebkitUserSelect: 'none' }}
        >
          <div
            role="button"
            tabIndex={0}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              setGiftShopOpen(true)
            }}
            style={{
              padding: '4px 11px',
              borderRadius: 999,
              background: near ? 'rgba(253, 242, 248, 0.97)' : 'rgba(255, 252, 248, 0.93)',
              border: '1.5px solid #ec4899',
              color: '#be185d',
              fontSize: 12,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.14)',
              cursor: 'pointer',
            }}
          >
            {near ? '💐 [E] ร้านดอกไม้ & ตุ๊กตา' : '🌸 ร้านดอกไม้ & ตุ๊กตา'}
          </div>
        </Html>
      )}
    </group>
  )
}

export function GiftShopModal() {
  const [, setTick] = useState(0)
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    return subscribeEconomy(() => setTick((t) => t + 1))
  }, [])

  if (!economyState.giftShopOpen) return null

  const handleBuy = (giftId: string) => {
    const res = buyGiftItem(giftId)
    setFeedback({ ok: res.ok, text: res.message })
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
      onClick={() => setGiftShopOpen(false)}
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
          border: '1.5px solid rgba(236, 72, 153, 0.45)',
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
                background: '#fdf2f8',
                color: '#db2777',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Heart size={18} />
            </span>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#9d174d' }}>
                ร้านดอกไม้ &amp; ตุ๊กตาหมี
              </div>
              <div style={{ fontSize: 11.5, color: '#6b7280', fontWeight: 600 }}>
                เงินของคุณ: {economyState.money.toLocaleString()} ฿
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setGiftShopOpen(false)}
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

        {feedback && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 10,
              background: feedback.ok ? '#ecfdf5' : '#fef2f2',
              border: `1px solid ${feedback.ok ? '#6ee7b7' : '#fecaca'}`,
              color: feedback.ok ? '#047857' : '#b91c1c',
              fontSize: 12.5,
              fontWeight: 700,
              marginBottom: 12,
            }}
          >
            {feedback.text}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {GIFT_CATALOG.map((gift) => {
            const owned = economyState.inventory.find((i) => i.id === gift.id)?.quantity ?? 0
            const canAfford = economyState.money >= gift.price
            return (
              <div
                key={gift.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: 13,
                  background: '#ffffff',
                  border: '1.5px solid rgba(244, 114, 182, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 26 }}>{gift.icon}</span>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: '#1f2937' }}>
                      {gift.name}
                      {owned > 0 && (
                        <span style={{ marginLeft: 6, fontSize: 11, color: '#db2777', fontWeight: 700 }}>
                          (มี {owned})
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#6b7280' }}>{gift.description}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleBuy(gift.id)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: 'none',
                    background: canAfford ? '#ec4899' : '#e5e7eb',
                    color: canAfford ? '#ffffff' : '#9ca3af',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  ซื้อ {gift.price} ฿
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/**
 * Listens for incoming 'gift_give' packets, syncs localPlayerState.heldItemId,
 * and shows the nearby "🎁 ให้ [ชื่อผู้เล่น] (G)" button + toast notifications.
 */
export function GiftInteractionHud() {
  const { isPhotoMode } = useAppSettings()
  const [, setTick] = useState(0)
  const [nearestTarget, setNearestTarget] = useState<{ id: string; name: string } | null>(null)
  const seenGiftIdsRef = useRef<Set<string>>(new Set())
  const cooldownUntilRef = useRef<number>(0)

  // Keep localPlayerState.heldItemId synced with economyState.heldItemId
  useEffect(() => {
    setLocalHeldItemId(economyState.heldItemId)
    return subscribeEconomy(() => {
      setLocalHeldItemId(economyState.heldItemId)
      setTick((t) => t + 1)
    })
  }, [])

  // Receive gifts sent to us over the existing LiveKit DataChannel
  useEffect(() => {
    return subscribeGiftGive((pkt) => {
      const myId = getLocalIdentity()
      if (!myId || pkt.toId !== myId) return
      if (seenGiftIdsRef.current.has(pkt.giftId)) return
      seenGiftIdsRef.current.add(pkt.giftId)
      receiveGiftItem(pkt.itemId, pkt.itemName, pkt.fromName)
      setLocalHeldItemId(pkt.itemId)
    })
  }, [])

  // Poll nearest remote player within 3.0 units when holding a gift
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!economyState.heldItemId) {
        setNearestTarget(null)
        return
      }
      const myId = getLocalIdentity()
      let best: { id: string; name: string } | null = null
      let bestDist = 3.0
      for (const p of remotePlayersMap.values()) {
        if (myId && p.identity === myId) continue
        const d = Math.hypot(p.x - localPlayerState.x, p.z - localPlayerState.z)
        if (d <= bestDist) {
          bestDist = d
          best = { id: p.identity, name: p.name || p.identity }
        }
      }
      setNearestTarget((prev) =>
        prev?.id === best?.id && prev?.name === best?.name ? prev : best,
      )
    }, 220)
    return () => window.clearInterval(id)
  }, [])

  const sendingRef = useRef(false)

  const handleGiveGift = async () => {
    const now = Date.now()
    if (sendingRef.current || now < cooldownUntilRef.current) return
    const itemId = economyState.heldItemId
    if (!itemId || !nearestTarget) return
    const gift = getGiftDef(itemId)
    const itemName = gift?.name ?? itemId
    const myId = getLocalIdentity()
    if (!myId) {
      showGiftNotice('ส่งไม่สำเร็จ กรุณาลองใหม่')
      return
    }

    sendingRef.current = true
    try {
      const ok = await sendGiftGivePacket({
        giftId: `${myId}-${now}-${Math.random().toString(36).slice(2, 7)}`,
        toId: nearestTarget.id,
        itemId,
        itemName,
      })
      if (!ok) {
        showGiftNotice('ส่งไม่สำเร็จ กรุณาลองใหม่')
        return
      }

      consumeGiftForGiving(itemId)
      setLocalHeldItemId(null)
      cooldownUntilRef.current = Date.now() + 1200
      showGiftNotice(`🎁 มอบ ${itemName} ให้ ${nearestTarget.name} แล้ว!`)
    } finally {
      sendingRef.current = false
    }
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.code === 'KeyG' && economyState.heldItemId && nearestTarget && !isPhotoMode) {
        e.preventDefault()
        void handleGiveGift()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  if (isPhotoMode) return null

  const heldGift = economyState.heldItemId ? getGiftDef(economyState.heldItemId) : null

  return (
    <>
      {heldGift && nearestTarget && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            void handleGiveGift()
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
            border: '1.5px solid #ec4899',
            background: 'rgba(253, 242, 248, 0.96)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            color: '#be185d',
            fontSize: 13.5,
            fontWeight: 800,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            cursor: 'pointer',
            boxShadow: '0 8px 24px rgba(236, 72, 153, 0.24)',
          }}
        >
          <Gift size={16} />
          <span>ให้ {nearestTarget.name} (G)</span>
        </button>
      )}

      {economyState.giftNotice && (
        <div
          onClick={(e) => {
            e.stopPropagation()
            clearGiftNotice()
          }}
          style={{
            position: 'fixed',
            top: 66,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 955,
            padding: '8px 16px',
            borderRadius: 999,
            background: 'rgba(255, 252, 248, 0.97)',
            border: '1.5px solid rgba(236, 72, 153, 0.5)',
            color: '#9d174d',
            fontSize: 13,
            fontWeight: 800,
            whiteSpace: 'nowrap',
            boxShadow: '0 10px 26px rgba(0, 0, 0, 0.16)',
            cursor: 'pointer',
          }}
        >
          {economyState.giftNotice}
        </div>
      )}
    </>
  )
}
