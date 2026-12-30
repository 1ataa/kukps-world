import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import {
  localPlayerState,
  setActiveBobberTarget,
  setLocalFishingState,
} from '../hooks/usePlayerSync'
import { useAppSettings } from '../hooks/useAppSettings'
import {
  addCaughtItem,
  economyState,
  pickupFishingRod,
  rollCatch,
  setFishShopOpen,
  setFishingStatus,
  subscribeEconomy,
} from '../hooks/useGameEconomy'

const POND_HALF_W = 8.2
const POND_HALF_D = 11.2
// Rod stand on south pond bank near XO tables; Fish Shop moved to left clearing between trees & XO/pond
const ROD_STAND_POS: [number, number, number] = [-2.2, 0, 12.4]
const FISH_SHOP_POS: [number, number, number] = [-10.8, 0, 18.2]

// Shared trigger bridge so HUD button or pond water click can start/cancel fishing
let triggerFishFn: (() => void) | null = null
export function triggerFishingAction() {
  triggerFishFn?.()
}

export function isNearPondEdge(x: number, z: number): boolean {
  const dx = Math.max(0, Math.abs(x) - POND_HALF_W)
  const dz = Math.max(0, Math.abs(z) - POND_HALF_D)
  const distToEdge = Math.hypot(dx, dz)
  return distToEdge < 3.4
}

export function getPondBobberTarget(px: number, pz: number): [number, number, number] {
  // Clamp point slightly inside pond water nearest to player
  const clampX = Math.max(-(POND_HALF_W - 1.6), Math.min(POND_HALF_W - 1.6, px * 0.72))
  const clampZ = Math.max(-(POND_HALF_D - 1.6), Math.min(POND_HALF_D - 1.6, pz * 0.78))
  // Ensure it stays visibly inside the water, not on the central plinth (radius ~2.8)
  if (Math.hypot(clampX, clampZ) < 3.1) {
    const ang = Math.atan2(pz, px)
    return [Math.cos(ang) * 4.2, 0.16, Math.sin(ang) * 4.2]
  }
  return [clampX, 0.16, clampZ]
}

export function FishingRodStand() {
  const { isPhotoMode } = useAppSettings()
  const [near, setNear] = useState(false)
  const [hasRod, setHasRod] = useState(economyState.hasFishingRod)
  const nearRef = useRef(false)

  useEffect(() => {
    return subscribeEconomy(() => {
      setHasRod(economyState.hasFishingRod)
    })
  }, [])

  useFrame(() => {
    const d = Math.hypot(localPlayerState.x - ROD_STAND_POS[0], localPlayerState.z - ROD_STAND_POS[2])
    const isClose = d < 3.0
    if (isClose !== nearRef.current) {
      nearRef.current = isClose
      setNear(isClose)
    }
  })

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.code === 'KeyE' && nearRef.current) {
        pickupFishingRod()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <group
      position={ROD_STAND_POS}
      rotation={[0, Math.PI, 0]}
      onClick={(e) => {
        e.stopPropagation()
        pickupFishingRod()
      }}
    >
      {/* Wooden base platform */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.16, 0.72]} />
        <meshStandardMaterial color="#a67c52" roughness={0.9} flatShading />
      </mesh>
      {/* Side A-frame posts */}
      <mesh position={[-0.65, 0.7, 0]} castShadow>
        <boxGeometry args={[0.12, 1.24, 0.14]} />
        <meshStandardMaterial color="#8f6b50" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0.65, 0.7, 0]} castShadow>
        <boxGeometry args={[0.12, 1.24, 0.14]} />
        <meshStandardMaterial color="#8f6b50" roughness={0.9} flatShading />
      </mesh>
      {/* Horizontal rack bar */}
      <mesh position={[0, 0.92, 0]} castShadow>
        <boxGeometry args={[1.42, 0.1, 0.12]} />
        <meshStandardMaterial color="#c99162" roughness={0.86} flatShading />
      </mesh>
      {/* 3 Low-poly fishing rods leaning on the rack */}
      {[-0.36, 0, 0.36].map((rx, idx) => (
        <group key={idx} position={[rx, 0.16, 0.08]} rotation={[-0.22, 0, (idx - 1) * 0.08]}>
          <mesh position={[0, 0.95, 0]} castShadow>
            <cylinderGeometry args={[0.022, 0.04, 1.9, 5]} />
            <meshStandardMaterial color={idx === 1 ? '#059669' : '#6b4f35'} roughness={0.78} flatShading />
          </mesh>
          <mesh position={[0, 0.35, 0.08]}>
            <cylinderGeometry args={[0.055, 0.055, 0.08, 6]} />
            <meshStandardMaterial color="#d1d5db" roughness={0.4} metalness={0.4} />
          </mesh>
        </group>
      ))}
      {/* Tackle bucket */}
      <mesh position={[0.98, 0.24, 0.1]} castShadow>
        <cylinderGeometry args={[0.24, 0.19, 0.44, 7]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.75} flatShading />
      </mesh>

      {/* Sign board "จุดตกปลา / FISHING" */}
      <mesh position={[0, 1.55, -0.08]} castShadow>
        <boxGeometry args={[1.5, 0.56, 0.1]} />
        <meshStandardMaterial color="#059669" roughness={0.82} flatShading />
      </mesh>
      <mesh position={[0, 1.55, -0.04]}>
        <boxGeometry args={[1.34, 0.42, 0.06]} />
        <meshStandardMaterial color="#fffcf7" roughness={0.9} flatShading />
      </mesh>

      {!isPhotoMode && (
      <Html
        position={[0, 2.25, 0]}
        center
        distanceFactor={10}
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
            pickupFishingRod()
          }}
          style={{
            padding: '4px 10px',
            borderRadius: 999,
            background: near ? 'rgba(236, 253, 245, 0.96)' : 'rgba(255, 252, 248, 0.92)',
            border: '1.5px solid #059669',
            color: '#047857',
            fontSize: 11.5,
            fontWeight: 700,
            whiteSpace: 'nowrap',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.14)',
            cursor: 'pointer',
          }}
        >
          {hasRod ? '🎣 จุดตกปลา / FISHING' : near ? '🎣 [E] หยิบเบ็ดตกปลา' : '🎣 จุดตกปลา / รับเบ็ด'}
        </div>
      </Html>
      )}
    </group>
  )
}

export function FishShopStall() {
  const { isPhotoMode, timeOfDay } = useAppSettings()
  const isLit = timeOfDay !== 'day'
  const vendorRef = useRef<THREE.Group>(null)
  const [near, setNear] = useState(false)
  const nearRef = useRef(false)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (vendorRef.current) {
      vendorRef.current.rotation.z = Math.sin(t * 1.4) * 0.03
      vendorRef.current.position.y = Math.sin(t * 2.2) * 0.02
    }
    const d = Math.hypot(localPlayerState.x - FISH_SHOP_POS[0], localPlayerState.z - FISH_SHOP_POS[2])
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
      if (e.code === 'KeyE' && nearRef.current) {
        setFishShopOpen(!economyState.fishShopOpen)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <group
      position={FISH_SHOP_POS}
      rotation={[0, Math.PI / 2, 0]}
      onClick={(e) => {
        e.stopPropagation()
        setFishShopOpen(true)
      }}
    >
      {/* Warm hanging shop lanterns under front eave */}
      {[-1.55, 1.55].map((lx) => (
        <mesh key={lx} position={[lx, 2.52, 0.96]}>
          <octahedronGeometry args={[0.16, 0]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#fbbf24"
            emissiveIntensity={isLit ? 1.7 : 0.35}
            roughness={0.3}
          />
        </mesh>
      ))}
      {/* Wooden counter base */}
      <mesh position={[0, 0.52, 0.45]} castShadow receiveShadow>
        <boxGeometry args={[3.4, 1.04, 1.0]} />
        <meshStandardMaterial color="#c99162" roughness={0.88} flatShading />
      </mesh>
      {/* Counter top */}
      <mesh position={[0, 1.06, 0.45]} castShadow receiveShadow>
        <boxGeometry args={[3.6, 0.12, 1.18]} />
        <meshStandardMaterial color="#e8c8a0" roughness={0.85} flatShading />
      </mesh>
      {/* Stall corner posts */}
      {[
        [-1.6, 1.5, 0.88],
        [1.6, 1.5, 0.88],
        [-1.6, 1.5, -0.88],
        [1.6, 1.5, -0.88],
      ].map(([px, py, pz], idx) => (
        <mesh key={idx} position={[px, py, pz]} castShadow>
          <boxGeometry args={[0.14, 3.0, 0.14]} />
          <meshStandardMaterial color="#8f6b50" roughness={0.9} flatShading />
        </mesh>
      ))}
      {/* Striped pastel awning roof */}
      {[-1.35, -0.81, -0.27, 0.27, 0.81, 1.35].map((sx, idx) => (
        <mesh
          key={sx}
          position={[sx, 2.95, 0.08]}
          rotation={[0.24, 0, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[0.55, 0.14, 2.35]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? '#059669' : '#fffcf7'}
            roughness={0.82}
            flatShading
          />
        </mesh>
      ))}

      {/* Wooden fish crates on counter */}
      {[-0.95, 0.0, 0.95].map((cx, idx) => (
        <group key={cx} position={[cx, 1.24, 0.45]}>
          <mesh castShadow>
            <boxGeometry args={[0.78, 0.24, 0.62]} />
            <meshStandardMaterial color="#a67c52" roughness={0.9} flatShading />
          </mesh>
          {/* Ice bed */}
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[0.66, 0.1, 0.5]} />
            <meshStandardMaterial color="#e0f2fe" roughness={0.35} flatShading />
          </mesh>
          {/* Little low-poly fish */}
          <mesh position={[-0.14, 0.16, 0.04]} rotation={[0, 0.3, 0]}>
            <boxGeometry args={[0.3, 0.08, 0.14]} />
            <meshStandardMaterial
              color={idx === 0 ? '#38bdf8' : idx === 1 ? '#fb923c' : '#f472b6'}
              roughness={0.65}
              flatShading
            />
          </mesh>
          <mesh position={[0.16, 0.16, -0.06]} rotation={[0, -0.5, 0]}>
            <boxGeometry args={[0.26, 0.07, 0.12]} />
            <meshStandardMaterial color="#60a5fa" roughness={0.65} flatShading />
          </mesh>
        </group>
      ))}

      {/* Low-poly NPC Vendor behind counter */}
      <group ref={vendorRef} position={[0, 0, -0.35]}>
        <mesh position={[0, 0.98, 0]} castShadow>
          <boxGeometry args={[0.68, 0.72, 0.42]} />
          <meshStandardMaterial color="#0f766e" roughness={0.85} flatShading />
        </mesh>
        {/* White apron */}
        <mesh position={[0, 0.92, 0.22]}>
          <boxGeometry args={[0.48, 0.6, 0.04]} />
          <meshStandardMaterial color="#fffcf7" roughness={0.88} flatShading />
        </mesh>
        {/* Head */}
        <mesh position={[0, 1.66, 0]} castShadow>
          <boxGeometry args={[0.58, 0.56, 0.56]} />
          <meshStandardMaterial color="#f3c69f" roughness={0.82} flatShading />
        </mesh>
        {/* Eyes */}
        <mesh position={[-0.13, 1.66, 0.29]}>
          <boxGeometry args={[0.07, 0.08, 0.03]} />
          <meshStandardMaterial color="#2f2622" />
        </mesh>
        <mesh position={[0.13, 1.66, 0.29]}>
          <boxGeometry args={[0.07, 0.08, 0.03]} />
          <meshStandardMaterial color="#2f2622" />
        </mesh>
        {/* Straw vendor hat */}
        <mesh position={[0, 1.98, 0]} castShadow>
          <cylinderGeometry args={[0.56, 0.62, 0.08, 8]} />
          <meshStandardMaterial color="#f5d48a" roughness={0.88} flatShading />
        </mesh>
        <mesh position={[0, 2.12, 0]} castShadow>
          <cylinderGeometry args={[0.32, 0.4, 0.24, 8]} />
          <meshStandardMaterial color="#e8c06f" roughness={0.88} flatShading />
        </mesh>
      </group>

      {/* Sign board "ร้านขายปลา / FISH SHOP" */}
      <mesh position={[0, 3.35, 0.95]} castShadow>
        <boxGeometry args={[2.3, 0.52, 0.12]} />
        <meshStandardMaterial color="#0284c7" roughness={0.8} flatShading />
      </mesh>
      <mesh position={[0, 3.35, 0.99]}>
        <boxGeometry args={[2.12, 0.38, 0.08]} />
        <meshStandardMaterial color="#fffcf7" roughness={0.9} flatShading />
      </mesh>

      {!isPhotoMode && (
      <Html
        position={[0, 3.92, 0.95]}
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
            setFishShopOpen(true)
          }}
          style={{
            padding: '4px 11px',
            borderRadius: 999,
            background: near ? 'rgba(224, 242, 254, 0.96)' : 'rgba(255, 252, 248, 0.93)',
            border: '1.5px solid #0284c7',
            color: '#0369a1',
            fontSize: 12,
            fontWeight: 700,
            whiteSpace: 'nowrap',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.14)',
            cursor: 'pointer',
          }}
        >
          {near ? '💰 [E] ร้านขายปลา / FISH SHOP' : '🏪 ร้านขายปลา / FISH SHOP'}
        </div>
      </Html>
      )}
    </group>
  )
}

export function PondFishingSystem() {
  const bobberRef = useRef<THREE.Group>(null)
  const lineMeshRef = useRef<THREE.Mesh>(null)
  const ringRef = useRef<THREE.Mesh>(null)
  const timerRef = useRef<number | null>(null)
  const biteTimerRef = useRef<number | null>(null)
  const isBiteRef = useRef(false)
  const [casting, setCasting] = useState(false)
  const [isBite, setIsBite] = useState(false)
  const [bobberPos, setBobberPos] = useState<[number, number, number]>([-2.2, 0.16, 8.2])
  const tmpStart = useMemo(() => new THREE.Vector3(), [])
  const tmpEnd = useMemo(() => new THREE.Vector3(), [])
  const tmpDir = useMemo(() => new THREE.Vector3(), [])
  const tmpUp = useMemo(() => new THREE.Vector3(0, 1, 0), [])

  const clearTimers = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (biteTimerRef.current !== null) {
      window.clearTimeout(biteTimerRef.current)
      biteTimerRef.current = null
    }
  }

  const cancelFishing = () => {
    clearTimers()
    isBiteRef.current = false
    setIsBite(false)
    setCasting(false)
    setFishingStatus('idle')
    setActiveBobberTarget(null)
    setLocalFishingState(economyState.hasFishingRod && economyState.isHoldingRod, false)
  }

  const startOrCancelFishing = () => {
    if (casting) {
      cancelFishing()
      return
    }
    if (!economyState.hasFishingRod || !economyState.isHoldingRod) return
    if (!isNearPondEdge(localPlayerState.x, localPlayerState.z)) return

    const target = getPondBobberTarget(localPlayerState.x, localPlayerState.z)
    setBobberPos(target)
    setCasting(true)
    isBiteRef.current = false
    setIsBite(false)
    setFishingStatus('casting')
    setActiveBobberTarget({ x: target[0], y: target[1], z: target[2] })
    setLocalFishingState(true, true)

    // Random wait: 6–10 seconds, with a strong bite shake in the final ~1.5 seconds
    const waitMs = 6000 + Math.random() * 4000
    const biteLeadMs = 1500
    biteTimerRef.current = window.setTimeout(() => {
      biteTimerRef.current = null
      isBiteRef.current = true
      setIsBite(true)
    }, Math.max(500, waitMs - biteLeadMs))

    timerRef.current = window.setTimeout(() => {
      clearTimers()
      const caught = rollCatch()
      addCaughtItem(caught)
      isBiteRef.current = false
      setIsBite(false)
      setCasting(false)
      setFishingStatus('idle')
      setActiveBobberTarget(null)
      setLocalFishingState(economyState.hasFishingRod && economyState.isHoldingRod, false)
    }, waitMs)
  }

  useEffect(() => {
    return subscribeEconomy(() => {
      setLocalFishingState(
        economyState.hasFishingRod && economyState.isHoldingRod,
        economyState.fishingStatus === 'casting',
      )
    })
  }, [])

  useEffect(() => {
    triggerFishFn = startOrCancelFishing
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.code === 'KeyF') {
        startOrCancelFishing()
      } else if (e.code === 'Escape' && casting) {
        cancelFishing()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      triggerFishFn = null
      window.removeEventListener('keydown', onKeyDown)
    }
  })

  useEffect(() => {
    return () => {
      clearTimers()
      setFishingStatus('idle')
      setActiveBobberTarget(null)
    }
  }, [])

  useFrame((state) => {
    if (!casting) return

    // Auto-cancel if player walks away from the pond or puts the rod away
    if (
      !economyState.isHoldingRod ||
      !isNearPondEdge(localPlayerState.x, localPlayerState.z) ||
      localPlayerState.isMoving
    ) {
      cancelFishing()
      return
    }

    const t = state.clock.elapsedTime
    const bite = isBiteRef.current
    const bobOffset = bite
      ? Math.sin(t * 24) * 0.11 - 0.04
      : Math.sin(t * 5.2) * 0.045
    const currentBobberY = bobberPos[1] + bobOffset

    if (bobberRef.current) {
      bobberRef.current.position.y = currentBobberY
    }

    if (ringRef.current) {
      const pulseSpeed = bite ? 3.0 : 1.0
      const phase = (t * pulseSpeed) % 1
      const scale = 1 + phase * (bite ? 2.4 : 1.3)
      ringRef.current.scale.set(scale, scale, 1)
      const mat = ringRef.current.material as THREE.MeshBasicMaterial
      mat.opacity = Math.max(0, (bite ? 0.9 : 0.6) * (1 - phase))
    }

    // Orient thin fishing line from right-hand rod tip down to bobber
    if (lineMeshRef.current) {
      const r = localPlayerState.rotationY
      const fwdX = Math.sin(r)
      const fwdZ = Math.cos(r)
      const rightX = Math.cos(r)
      const rightZ = -Math.sin(r)
      tmpStart.set(
        localPlayerState.x + fwdX * 1.45 + rightX * 0.5,
        localPlayerState.y + 1.85 + (bite ? Math.sin(t * 28) * 0.06 : 0),
        localPlayerState.z + fwdZ * 1.45 + rightZ * 0.5,
      )
      tmpEnd.set(bobberPos[0], currentBobberY + 0.08, bobberPos[2])
      tmpDir.subVectors(tmpEnd, tmpStart)
      const len = tmpDir.length()
      if (len > 0.01) {
        lineMeshRef.current.position.addVectors(tmpStart, tmpEnd).multiplyScalar(0.5)
        lineMeshRef.current.scale.set(1, len, 1)
        tmpDir.normalize()
        lineMeshRef.current.quaternion.setFromUnitVectors(tmpUp, tmpDir)
      }
    }
  })

  if (!casting) return null

  return (
    <group>
      {/* Thin fishing line from rod tip to bobber */}
      <mesh ref={lineMeshRef}>
        <cylinderGeometry args={[0.008, 0.008, 1, 4]} />
        <meshBasicMaterial color="#e2e8f0" transparent opacity={0.9} />
      </mesh>

      <group ref={bobberRef} position={bobberPos}>
        {/* Red-and-white floating bobber */}
        <mesh position={[0, 0.06, 0]} castShadow>
          <sphereGeometry args={[0.11, 8, 8]} />
          <meshStandardMaterial color="#ef4444" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.01, 0]}>
          <sphereGeometry args={[0.105, 8, 6]} />
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
        {/* Animated water ripple ring */}
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.18, 0.28, 16]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.7} />
        </mesh>
        <Html
          position={[0, 0.58, 0]}
          center
          distanceFactor={10}
          wrapperClass="html-pass-through"
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          <div
            style={{
              padding: '3px 9px',
              borderRadius: 999,
              background: isBite ? 'rgba(254, 243, 199, 0.96)' : 'rgba(255,252,248,0.92)',
              border: isBite ? '1.5px solid #f59e0b' : '1px solid #0ea5e9',
              color: isBite ? '#b45309' : '#0369a1',
              fontSize: 11,
              fontWeight: 800,
              whiteSpace: 'nowrap',
            }}
          >
            {isBite ? '⚡ ปลากินเบ็ดแล้ว!!' : '🎣 กำลังรอปลากินเบ็ด...'}
          </div>
        </Html>
      </group>
    </group>
  )
}
