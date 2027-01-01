import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import type * as THREE from 'three'
import {
  RIDE_INTERACT_RANGE,
  SEAT_INTERACT_RANGE,
  activeRide,
  clearLocalOccupancy,
  isSlotOccupied,
  localPlayerState,
  requireWithinInteractRange,
  setActiveRide,
  setLocalEmote,
  setLocalRidingId,
  setLocalSeatId,
  setPendingSeatTarget,
  showOccupancyNotice,
  useLocalOccupied,
} from '../hooks/usePlayerSync'
import { useAppSettings } from '../hooks/useAppSettings'

interface PromptTarget {
  id: string
  x: number
  y: number
  z: number
  rotY: number
  label: string
  ride?: { kind: 'carousel' | 'swing'; index: number }
}

const CAROUSEL_POS: [number, number, number] = [0, 0, -24.5]
const CAROUSEL_RADIUS = 1.85
const CAROUSEL_SPIN_SPEED = 0.75
const SWING_POS: [number, number, number] = [6.8, 0, -22.0]
const SWING_OFFSETS_X = [-0.6, 0.6]
const HORSE_COLORS = ['#fdfaf4', '#f7b2c4', '#fde08d', '#9ec5fe']

const MAT_SEATS: PromptTarget[] = [
  { id: 'mat-1', x: -6.8, y: 0.03, z: -20.6, rotY: 0, label: 'นั่งเสื่อ' },
  { id: 'mat-2', x: -6.8, y: 0.03, z: -26.4, rotY: 0, label: 'นั่งเสื่อ' },
]

/** Shared wall-clock seconds so carousel & swings stay synchronized across all clients */
export function getSyncedAttractionTime(): number {
  return (Date.now() * 0.001) % 86400
}

export function getCarouselHorsePose(t: number, spin: number, index: number) {
  const ang = (index / 4) * Math.PI * 2
  const worldAng = ang - spin
  const x = CAROUSEL_POS[0] + Math.cos(worldAng) * CAROUSEL_RADIUS
  const z = CAROUSEL_POS[2] + Math.sin(worldAng) * CAROUSEL_RADIUS
  const horseY = 0.85 + Math.sin(t * 2.4 + index * 1.57) * 0.16
  return { x, y: horseY - 0.12, z, rotY: spin - ang, horseY }
}

export function getSyncedCarouselPose(index: number) {
  const t = getSyncedAttractionTime()
  const spin = t * CAROUSEL_SPIN_SPEED
  return getCarouselHorsePose(t, spin, index)
}

export function getSwingSeatPose(t: number, index: number) {
  const phase = index === 0 ? 0 : 1.8
  const amp = index === 0 ? 0.22 : 0.18
  const angle = Math.sin(t * 1.45 + phase) * amp
  const x = SWING_POS[0] + SWING_OFFSETS_X[index]
  const dy = -1.9 * Math.cos(angle)
  const dz = -1.9 * Math.sin(angle)
  const seatY = 2.5 + dy
  return { x, y: seatY - 0.3, z: SWING_POS[2] + dz, rotY: 0, angle }
}

export function getSyncedSwingPose(index: number) {
  return getSwingSeatPose(getSyncedAttractionTime(), index)
}

export default function ParkAttractions() {
  const { isPhotoMode } = useAppSettings()
  const isOccupied = useLocalOccupied()
  const spinRef = useRef<THREE.Group>(null)
  const spinAngleRef = useRef(0)
  const elapsedRef = useRef(0)
  const horseRefs = useRef<Array<THREE.Group | null>>([])
  const swingRefs = useRef<Array<THREE.Group | null>>([])
  const liveTargetsRef = useRef<PromptTarget[]>([...MAT_SEATS])

  const [nearest, setNearest] = useState<PromptTarget | null>(null)
  const nearestRef = useRef<PromptTarget | null>(null)

  const toggleInteractSpot = (spot: PromptTarget | null) => {
    if (
      activeRide ||
      localPlayerState.currentSeatId ||
      localPlayerState.ridingId ||
      localPlayerState.emote === 'sit'
    ) {
      if (activeRide || localPlayerState.currentSeatId || localPlayerState.ridingId || spot) {
        clearLocalOccupancy()
        setLocalEmote('idle')
        setPendingSeatTarget(null)
        return
      }
    }
    if (!spot) return
    const maxRange = spot.ride ? RIDE_INTERACT_RANGE : SEAT_INTERACT_RANGE
    if (!requireWithinInteractRange(spot.x, spot.z, maxRange)) return
    if (isSlotOccupied(spot.id)) {
      showOccupancyNotice('มีคนนั่งอยู่')
      return
    }
    if (spot.ride) {
      clearLocalOccupancy()
      setActiveRide({ ...spot.ride, id: spot.id })
      setLocalRidingId(spot.id)
    } else {
      clearLocalOccupancy()
      setActiveRide(null)
      setLocalSeatId(spot.id)
    }
    setPendingSeatTarget({ x: spot.x, y: spot.y, z: spot.z, rotationY: spot.rotY })
    setLocalEmote('sit')
  }

  const handleHorseClick = (index: number) => {
    const pose = getCarouselHorsePose(elapsedRef.current, spinAngleRef.current, index)
    toggleInteractSpot({
      id: `carousel-${index}`,
      x: pose.x,
      y: pose.y,
      z: pose.z,
      rotY: pose.rotY,
      label: 'นั่งม้าหมุน',
      ride: { kind: 'carousel', index },
    })
  }

  const handleSwingClick = (index: number) => {
    const pose = getSwingSeatPose(elapsedRef.current, index)
    toggleInteractSpot({
      id: `swing-${index}`,
      x: pose.x,
      y: pose.y,
      z: pose.z,
      rotY: pose.rotY,
      label: 'นั่งชิงช้า',
      ride: { kind: 'swing', index },
    })
  }

  useFrame(() => {
    const t = getSyncedAttractionTime()
    const spin = t * CAROUSEL_SPIN_SPEED
    elapsedRef.current = t
    spinAngleRef.current = spin

    if (spinRef.current) {
      spinRef.current.rotation.y = spin
    }

    // Animate carousel horses
    const liveTargets: PromptTarget[] = [...MAT_SEATS]
    for (let i = 0; i < 4; i++) {
      const pose = getCarouselHorsePose(t, spin, i)
      const h = horseRefs.current[i]
      if (h) h.position.y = pose.horseY
      liveTargets.push({
        id: `carousel-${i}`,
        x: pose.x,
        y: pose.y,
        z: pose.z,
        rotY: pose.rotY,
        label: 'นั่งม้าหมุน',
        ride: { kind: 'carousel', index: i },
      })
    }

    // Animate swing seats
    for (let i = 0; i < 2; i++) {
      const pose = getSwingSeatPose(t, i)
      const s = swingRefs.current[i]
      if (s) s.rotation.x = pose.angle
      liveTargets.push({
        id: `swing-${i}`,
        x: pose.x,
        y: pose.y,
        z: pose.z,
        rotY: pose.rotY,
        label: 'นั่งชิงช้า',
        ride: { kind: 'swing', index: i },
      })
    }

    // Keep player riding attached smoothly to moving horse or swing
    if (activeRide && localPlayerState.emote === 'sit') {
      if (activeRide.kind === 'carousel') {
        const pose = getCarouselHorsePose(t, spin, activeRide.index)
        setPendingSeatTarget({ x: pose.x, y: pose.y, z: pose.z, rotationY: pose.rotY })
      } else if (activeRide.kind === 'swing') {
        const pose = getSwingSeatPose(t, activeRide.index)
        setPendingSeatTarget({ x: pose.x, y: pose.y, z: pose.z, rotationY: pose.rotY })
      }
    }

    liveTargetsRef.current = liveTargets
  })

  useEffect(() => {
    const checkNearest = () => {
      let closest: PromptTarget | null = null
      let bestDist = Infinity
      for (const item of liveTargetsRef.current) {
        if (isSlotOccupied(item.id)) continue
        const maxRange = item.ride ? RIDE_INTERACT_RANGE : SEAT_INTERACT_RANGE
        const dx = localPlayerState.x - item.x
        const dz = localPlayerState.z - item.z
        const dist = Math.hypot(dx, dz)
        if (dist <= maxRange && dist < bestDist) {
          bestDist = dist
          closest = item
        }
      }
      nearestRef.current = closest
      setNearest((prev) => (prev?.id === closest?.id ? prev : closest))
    }
    checkNearest()
    const id = window.setInterval(checkNearest, 150)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.defaultPrevented || e.code !== 'KeyE') return

      const ownsOccupancy =
        activeRide?.kind === 'carousel' ||
        activeRide?.kind === 'swing' ||
        Boolean(localPlayerState.currentSeatId?.startsWith('mat-'))

      if (ownsOccupancy) {
        e.preventDefault()
        clearLocalOccupancy()
        setLocalEmote('idle')
        setPendingSeatTarget(null)
        return
      }

      if (!nearestRef.current) return
      e.preventDefault()
      toggleInteractSpot(nearestRef.current)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <group>
      {/* Carousel */}
      <group position={CAROUSEL_POS}>
        <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[3.1, 3.3, 0.24, 12]} />
          <meshStandardMaterial color="#f5e6c8" roughness={0.88} flatShading />
        </mesh>

        <group ref={spinRef}>
          <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[2.75, 2.85, 0.16, 12]} />
            <meshStandardMaterial color="#fdf6ec" roughness={0.85} flatShading />
          </mesh>
          <mesh position={[0, 1.8, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.3, 3.0, 8]} />
            <meshStandardMaterial color="#f0cf75" roughness={0.35} metalness={0.45} flatShading />
          </mesh>
          <mesh position={[0, 3.55, 0]} castShadow>
            <coneGeometry args={[3.25, 1.35, 12]} />
            <meshStandardMaterial color="#f5a9c0" roughness={0.78} flatShading />
          </mesh>
          <mesh position={[0, 2.88, 0]} castShadow>
            <cylinderGeometry args={[3.2, 3.2, 0.24, 12]} />
            <meshStandardMaterial color="#fff9f0" roughness={0.82} flatShading />
          </mesh>
          <mesh position={[0, 4.32, 0]} castShadow>
            <octahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial color="#f5c84c" roughness={0.3} metalness={0.5} flatShading />
          </mesh>

          {HORSE_COLORS.map((color, i) => {
            const ang = (i / 4) * Math.PI * 2
            const px = Math.cos(ang) * CAROUSEL_RADIUS
            const pz = Math.sin(ang) * CAROUSEL_RADIUS
            return (
              <group key={i} position={[px, 0, pz]} rotation={[0, -ang, 0]}>
                <mesh position={[0, 1.6, 0]}>
                  <cylinderGeometry args={[0.045, 0.045, 2.6, 5]} />
                  <meshStandardMaterial color="#e8c468" roughness={0.35} metalness={0.4} />
                </mesh>
                <group
                  ref={(el) => {
                    horseRefs.current[i] = el
                  }}
                  position={[0, 0.85, 0]}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleHorseClick(i)
                  }}
                >
                  <mesh castShadow>
                    <boxGeometry args={[0.38, 0.34, 0.72]} />
                    <meshStandardMaterial color={color} roughness={0.8} flatShading />
                  </mesh>
                  <mesh position={[0, 0.26, 0.28]} rotation={[-0.35, 0, 0]} castShadow>
                    <boxGeometry args={[0.24, 0.38, 0.24]} />
                    <meshStandardMaterial color={color} roughness={0.8} flatShading />
                  </mesh>
                  <mesh position={[0, 0.2, 0]} castShadow>
                    <boxGeometry args={[0.42, 0.1, 0.26]} />
                    <meshStandardMaterial color="#059669" roughness={0.78} flatShading />
                  </mesh>
                </group>
              </group>
            )
          })}
        </group>
      </group>

      {/* Swing Set */}
      <group position={SWING_POS}>
        <mesh position={[0, 2.55, 0]} castShadow>
          <boxGeometry args={[3.4, 0.16, 0.16]} />
          <meshStandardMaterial color="#a67c52" roughness={0.88} flatShading />
        </mesh>
        {[-1.5, 1.5].map((lx) => (
          <group key={lx}>
            <mesh position={[lx, 1.28, -0.55]} rotation={[0.24, 0, 0]} castShadow>
              <boxGeometry args={[0.14, 2.7, 0.14]} />
              <meshStandardMaterial color="#8f6b50" roughness={0.9} flatShading />
            </mesh>
            <mesh position={[lx, 1.28, 0.55]} rotation={[-0.24, 0, 0]} castShadow>
              <boxGeometry args={[0.14, 2.7, 0.14]} />
              <meshStandardMaterial color="#8f6b50" roughness={0.9} flatShading />
            </mesh>
          </group>
        ))}

        {SWING_OFFSETS_X.map((x, i) => (
          <group
            key={i}
            ref={(el) => {
              swingRefs.current[i] = el
            }}
            position={[x, 2.5, 0]}
            onClick={(e) => {
              e.stopPropagation()
              handleSwingClick(i)
            }}
          >
            <mesh position={[-0.28, -0.95, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 1.9, 4]} />
              <meshStandardMaterial color="#6e655c" roughness={0.8} />
            </mesh>
            <mesh position={[0.28, -0.95, 0]}>
              <cylinderGeometry args={[0.02, 0.02, 1.9, 4]} />
              <meshStandardMaterial color="#6e655c" roughness={0.8} />
            </mesh>
            <mesh position={[0, -1.9, 0]} castShadow>
              <boxGeometry args={[0.72, 0.09, 0.38]} />
              <meshStandardMaterial color="#d29c6e" roughness={0.85} flatShading />
            </mesh>
          </group>
        ))}
      </group>

      {/* Picnic Mats */}
      {[
        { pos: [-6.8, 0, -20.6] as [number, number, number], matColor: '#f7b2c4' },
        { pos: [-6.8, 0, -26.4] as [number, number, number], matColor: '#9cd198' },
      ].map(({ pos, matColor }, idx) => (
        <group
          key={idx}
          position={pos}
          onClick={(e) => {
            e.stopPropagation()
            toggleInteractSpot(MAT_SEATS[idx])
          }}
        >
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
            <planeGeometry args={[2.8, 2.2]} />
            <meshStandardMaterial color={matColor} roughness={0.94} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.036, 0]}>
            <planeGeometry args={[2.2, 1.65]} />
            <meshStandardMaterial color="#fffcf7" roughness={0.94} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
            <planeGeometry args={[1.4, 1.05]} />
            <meshStandardMaterial color={matColor} roughness={0.94} />
          </mesh>
          <mesh position={[0.75, 0.18, -0.55]} castShadow>
            <boxGeometry args={[0.48, 0.28, 0.36]} />
            <meshStandardMaterial color="#c99162" roughness={0.88} flatShading />
          </mesh>
          <mesh position={[0.75, 0.36, -0.55]}>
            <torusGeometry args={[0.16, 0.025, 5, 10, Math.PI]} />
            <meshStandardMaterial color="#8f6b50" roughness={0.9} />
          </mesh>
        </group>
      ))}

      {!isPhotoMode && nearest && !isOccupied && (
        <Html
          position={[nearest.x, nearest.y + 1.4, nearest.z]}
          center
          distanceFactor={10}
          occlude={false}
          zIndexRange={[90, 0]}
          style={{ pointerEvents: 'auto', userSelect: 'none', WebkitUserSelect: 'none' }}
        >
          <div
            role="button"
            tabIndex={0}
            className="scene-html-pill"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              toggleInteractSpot(nearest)
            }}
          >
            [E] {nearest.label}
          </div>
        </Html>
      )}
    </group>
  )
}
