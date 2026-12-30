import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import {
  SEAT_INTERACT_RANGE,
  clearLocalOccupancy,
  isSlotOccupied,
  localPlayerState,
  requireWithinInteractRange,
  setLocalEmote,
  setLocalSeatId,
  setPendingSeatTarget,
  showOccupancyNotice,
} from '../hooks/usePlayerSync'
import { useAppSettings } from '../hooks/useAppSettings'

interface BenchSpot {
  id: string
  pos: [number, number, number]
  rotY: number
}

interface SeatSpot {
  id: string
  benchId: string
  x: number
  y: number
  z: number
  rotY: number
}

const BENCHES: BenchSpot[] = [
  { id: 'b1', pos: [-9.8, 0, -5], rotY: Math.PI / 2 },
  { id: 'b2', pos: [-9.8, 0, 5], rotY: Math.PI / 2 },
  { id: 'b3', pos: [9.8, 0, -5], rotY: -Math.PI / 2 },
  { id: 'b4', pos: [9.8, 0, 5], rotY: -Math.PI / 2 },
]

const INTERACT_DISTANCE = SEAT_INTERACT_RANGE

export default function InteractableChairs() {
  const { isPhotoMode } = useAppSettings()
  const [nearestBenchId, setNearestBenchId] = useState<string | null>(null)
  const nearestSeatRef = useRef<SeatSpot | null>(null)
  const nearestBenchRef = useRef<string | null>(null)

  const seats = useMemo<SeatSpot[]>(() => {
    const list: SeatSpot[] = []
    for (const bench of BENCHES) {
      const cos = Math.cos(bench.rotY)
      const sin = Math.sin(bench.rotY)
      // Two cozy seats along each bench length (local X = -0.52 and +0.52)
      for (const side of [-0.52, 0.52]) {
        const wx = bench.pos[0] + side * cos
        const wz = bench.pos[2] - side * sin
        list.push({
          id: `${bench.id}-${side > 0 ? 'r' : 'l'}`,
          benchId: bench.id,
          x: wx,
          y: 0.14,
          z: wz,
          rotY: bench.rotY,
        })
      }
    }
    return list
  }, [])

  useFrame(() => {
    let closestSeat: SeatSpot | null = null
    let bestDist = INTERACT_DISTANCE

    for (const seat of seats) {
      if (isSlotOccupied(seat.id)) continue
      const dx = localPlayerState.x - seat.x
      const dz = localPlayerState.z - seat.z
      const dist = Math.sqrt(dx * dx + dz * dz)
      if (dist < bestDist) {
        bestDist = dist
        closestSeat = seat
      }
    }

    nearestSeatRef.current = closestSeat
    const nextBenchId = closestSeat ? closestSeat.benchId : null
    if (nextBenchId !== nearestBenchRef.current) {
      nearestBenchRef.current = nextBenchId
      setNearestBenchId(nextBenchId)
    }
  })

  const toggleSitOnSeat = (seat: SeatSpot) => {
    if (localPlayerState.emote === 'sit' || localPlayerState.currentSeatId) {
      clearLocalOccupancy()
      setLocalEmote('idle')
      setPendingSeatTarget(null)
      return
    }
    if (!requireWithinInteractRange(seat.x, seat.z, SEAT_INTERACT_RANGE)) return
    if (isSlotOccupied(seat.id)) {
      showOccupancyNotice('มีคนนั่งอยู่')
      return
    }
    clearLocalOccupancy()
    setLocalSeatId(seat.id)
    setPendingSeatTarget({
      x: seat.x,
      y: seat.y,
      z: seat.z,
      rotationY: seat.rotY,
    })
    setLocalEmote('sit')
  }

  const handleBenchInteract = (benchId: string) => {
    if (localPlayerState.emote === 'sit' || localPlayerState.currentSeatId) {
      clearLocalOccupancy()
      setLocalEmote('idle')
      setPendingSeatTarget(null)
      return
    }
    const allBenchSeats = seats.filter((s) => s.benchId === benchId)
    if (allBenchSeats.length === 0) return
    let nearestAny = allBenchSeats[0]
    let nearestDist = Infinity
    for (const s of allBenchSeats) {
      const d = Math.hypot(localPlayerState.x - s.x, localPlayerState.z - s.z)
      if (d < nearestDist) {
        nearestDist = d
        nearestAny = s
      }
    }
    // Check distance BEFORE occupancy so far-away clicks never leak or warp
    if (!requireWithinInteractRange(nearestAny.x, nearestAny.z, SEAT_INTERACT_RANGE)) return

    const available = allBenchSeats.filter((s) => !isSlotOccupied(s.id))
    if (available.length === 0) {
      showOccupancyNotice('มีคนนั่งอยู่')
      return
    }
    let best = available[0]
    let bestDist = Infinity
    for (const s of available) {
      const d = Math.hypot(localPlayerState.x - s.x, localPlayerState.z - s.z)
      if (d < bestDist) {
        bestDist = d
        best = s
      }
    }
    toggleSitOnSeat(best)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.defaultPrevented || e.code !== 'KeyE') return

      if (localPlayerState.currentSeatId?.startsWith('b')) {
        e.preventDefault()
        clearLocalOccupancy()
        setLocalEmote('idle')
        setPendingSeatTarget(null)
        return
      }
      const seat = nearestSeatRef.current
      if (!seat) return
      e.preventDefault()
      toggleSitOnSeat(seat)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <group>
      {BENCHES.map((bench) => {
        const isNear = nearestBenchId === bench.id
        return (
          <group
            key={bench.id}
            position={bench.pos}
            rotation={[0, bench.rotY, 0]}
            onClick={(e) => {
              e.stopPropagation()
              handleBenchInteract(bench.id)
            }}
          >
            <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.1, 0.12, 0.56]} />
              <meshStandardMaterial color="#d29c6e" roughness={0.85} flatShading />
            </mesh>
            <mesh position={[0, 0.78, -0.22]} rotation={[0.18, 0, 0]} castShadow>
              <boxGeometry args={[2.1, 0.42, 0.1]} />
              <meshStandardMaterial color="#c99162" roughness={0.85} flatShading />
            </mesh>
            <mesh position={[-0.78, 0.22, 0]} castShadow>
              <boxGeometry args={[0.14, 0.44, 0.44]} />
              <meshStandardMaterial color="#6e7f72" roughness={0.7} />
            </mesh>
            <mesh position={[0.78, 0.22, 0]} castShadow>
              <boxGeometry args={[0.14, 0.44, 0.44]} />
              <meshStandardMaterial color="#6e7f72" roughness={0.7} />
            </mesh>

            {!isPhotoMode &&
              isNear &&
              localPlayerState.emote !== 'sit' &&
              !localPlayerState.currentSeatId &&
              !localPlayerState.ridingId && (
              <Html
                position={[0, 1.45, 0]}
                center
                distanceFactor={10}
                style={{ pointerEvents: 'auto', userSelect: 'none', WebkitUserSelect: 'none' }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleBenchInteract(bench.id)
                  }}
                  style={{
                    width: 'max-content',
                    padding: '4px 11px',
                    borderRadius: 999,
                    background: 'rgba(255, 255, 255, 0.94)',
                    border: '1px solid rgba(5, 150, 105, 0.4)',
                    color: '#059669',
                    fontSize: 12,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.14)',
                    pointerEvents: 'auto',
                    cursor: 'pointer',
                  }}
                >
                  [E] นั่ง
                </div>
              </Html>
            )}
          </group>
        )
      })}
    </group>
  )
}
