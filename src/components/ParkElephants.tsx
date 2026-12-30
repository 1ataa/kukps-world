import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import {
  RIDE_INTERACT_RANGE,
  activeRide,
  clearLocalOccupancy,
  isSlotOccupied,
  localPlayerState,
  requireWithinInteractRange,
  setActiveRide,
  setLocalEmote,
  setLocalRidingId,
  setPendingSeatTarget,
  showOccupancyNotice,
} from '../hooks/usePlayerSync'

interface ElephantProps {
  id: string
  index: number
  position: [number, number, number]
  rotationY: number
  scale?: number
  isBaby?: boolean
}

const ANIM_DURATION = 1.8

function LowPolyElephant({
  id,
  index,
  position,
  rotationY,
  scale = 1,
  isBaby = false,
}: ElephantProps) {
  const rootRef = useRef<THREE.Group>(null)
  const trunkRef = useRef<THREE.Group>(null)
  const leftEarRef = useRef<THREE.Group>(null)
  const rightEarRef = useRef<THREE.Group>(null)
  const headRef = useRef<THREE.Group>(null)
  const animTimerRef = useRef(0)
  const [emoteText, setEmoteText] = useState<string | null>(null)
  const [emoteKey, setEmoteKey] = useState(0)

  const bodyColor = isBaby ? '#b2c4d4' : '#96abc0'
  const earColor = isBaby ? '#a4b8ca' : '#869db3'
  const innerEarColor = '#e9b9c8'
  const toeColor = '#e8e2d5'

  const getMountPose = (t: number) => {
    // Gentle living sway so the elephant feels alive while standing/ridden
    const swayYaw = Math.sin(t * 0.45 + index * 2.1) * 0.1
    const bobY = Math.sin(t * 1.4 + index * 1.3) * 0.035
    const yaw = rotationY + swayYaw
    const localZ = 0.08 * scale
    const mountX = position[0] + Math.sin(yaw) * localZ
    const mountZ = position[2] + Math.cos(yaw) * localZ
    // Seated player drops by ~0.28 internally; position hips comfortably on top of the back
    const mountY = position[1] + 1.84 * scale + bobY
    return { x: mountX, y: mountY, z: mountZ, rotationY: yaw, bobY }
  }

  const triggerReaction = () => {
    animTimerRef.current = ANIM_DURATION
    setEmoteText(isBaby ? '💗 ปู๊นๆ!' : '🐘 ปู๊นๆ! 💗')
    setEmoteKey((k) => k + 1)
  }

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()

    // If already riding this elephant, dismount cleanly beside it
    if (localPlayerState.ridingId === id) {
      const sideX = position[0] + Math.cos(rotationY) * (isBaby ? 1.35 : 1.75)
      const sideZ = position[2] - Math.sin(rotationY) * (isBaby ? 1.35 : 1.75)
      clearLocalOccupancy()
      setLocalEmote('idle')
      setPendingSeatTarget({ x: sideX, y: 0, z: sideZ, rotationY })
      return
    }

    // Compute live world position and require proximity BEFORE occupancy or mounting
    const pose = getMountPose(performance.now() * 0.001)
    if (!requireWithinInteractRange(pose.x, pose.z, RIDE_INTERACT_RANGE)) return

    // Single occupancy: ignore mount if another player is already riding this elephant
    if (isSlotOccupied(id)) {
      showOccupancyNotice('มีคนนั่งอยู่')
      return
    }

    triggerReaction()
    clearLocalOccupancy()
    setActiveRide({ kind: 'elephant', index, id })
    setLocalRidingId(id)
    setPendingSeatTarget({ x: pose.x, y: pose.y, z: pose.z, rotationY: pose.rotationY })
    setLocalEmote('sit')
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.defaultPrevented) return
      if (e.code === 'KeyE' && localPlayerState.ridingId === id) {
        e.preventDefault()
        const sideX = position[0] + Math.cos(rotationY) * (isBaby ? 1.35 : 1.75)
        const sideZ = position[2] - Math.sin(rotationY) * (isBaby ? 1.35 : 1.75)
        clearLocalOccupancy()
        setLocalEmote('idle')
        setPendingSeatTarget({ x: sideX, y: 0, z: sideZ, rotationY })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [id, isBaby, position, rotationY])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime

    const pose = getMountPose(t)
    if (rootRef.current) {
      rootRef.current.rotation.y = pose.rotationY
      rootRef.current.position.y = position[1] + pose.bobY
    }

    // Keep rider locked cleanly on the elephant's back while riding
    if (
      activeRide?.kind === 'elephant' &&
      activeRide.id === id &&
      localPlayerState.ridingId === id &&
      localPlayerState.emote === 'sit'
    ) {
      setPendingSeatTarget({ x: pose.x, y: pose.y, z: pose.z, rotationY: pose.rotationY })
    }

    if (animTimerRef.current > 0) {
      animTimerRef.current = Math.max(0, animTimerRef.current - dt)
      const progress = 1 - animTimerRef.current / ANIM_DURATION
      const lift = Math.sin(progress * Math.PI) * 1.15 + Math.sin(progress * Math.PI * 5) * 0.14
      const earFlap = Math.sin(progress * Math.PI * 7) * 0.36

      if (trunkRef.current) {
        trunkRef.current.rotation.x = THREE.MathUtils.lerp(trunkRef.current.rotation.x, -lift, dt * 14)
      }
      if (leftEarRef.current && rightEarRef.current) {
        leftEarRef.current.rotation.y = THREE.MathUtils.lerp(leftEarRef.current.rotation.y, 0.32 + earFlap, dt * 16)
        rightEarRef.current.rotation.y = THREE.MathUtils.lerp(rightEarRef.current.rotation.y, -0.32 - earFlap, dt * 16)
      }
      if (headRef.current) {
        headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, -0.14 * Math.sin(progress * Math.PI), dt * 10)
      }

      if (animTimerRef.current === 0) {
        setEmoteText(null)
      }
    } else {
      const idleSway = Math.sin(t * 1.6 + (isBaby ? 1.5 : 0)) * 0.08
      const idleEar = Math.sin(t * 1.1 + (isBaby ? 2.1 : 0)) * 0.06
      if (trunkRef.current) {
        trunkRef.current.rotation.x = THREE.MathUtils.lerp(trunkRef.current.rotation.x, idleSway, dt * 6)
      }
      if (leftEarRef.current && rightEarRef.current) {
        leftEarRef.current.rotation.y = THREE.MathUtils.lerp(leftEarRef.current.rotation.y, 0.22 + idleEar, dt * 6)
        rightEarRef.current.rotation.y = THREE.MathUtils.lerp(rightEarRef.current.rotation.y, -0.22 - idleEar, dt * 6)
      }
      if (headRef.current) {
        headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, 0, dt * 6)
      }
    }
  })

  return (
    <group
      ref={rootRef}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={scale}
      onClick={handleClick}
    >
      {/* 4 Legs */}
      {[
        [-0.45, 0.48, 0.52],
        [0.45, 0.48, 0.52],
        [-0.45, 0.48, -0.55],
        [0.45, 0.48, -0.55],
      ].map(([lx, ly, lz], i) => (
        <group key={i} position={[lx, ly, lz]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.22, 0.24, 0.96, 6]} />
            <meshStandardMaterial color={bodyColor} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0, -0.42, 0.16]}>
            <boxGeometry args={[0.26, 0.1, 0.12]} />
            <meshStandardMaterial color={toeColor} roughness={0.85} flatShading />
          </mesh>
        </group>
      ))}

      {/* Body */}
      <mesh position={[0, 1.24, 0]} scale={[1, 0.92, 1.28]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.88, 1]} />
        <meshStandardMaterial color={bodyColor} roughness={0.88} flatShading />
      </mesh>

      {/* Invisible raycast hitbox pad on back so clicking anywhere on the back mounts */}
      <mesh position={[0, 1.93, 0.06]}>
        <boxGeometry args={[0.82, 0.1, 0.72]} />
        <meshStandardMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Tail */}
      <mesh position={[0, 1.15, -1.16]} rotation={[0.38, 0, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.06, 0.58, 5]} />
        <meshStandardMaterial color={earColor} roughness={0.9} flatShading />
      </mesh>

      {/* Head group */}
      <group ref={headRef} position={[0, 1.56, 0.98]}>
        <mesh castShadow receiveShadow>
          <dodecahedronGeometry args={[0.58, 1]} />
          <meshStandardMaterial color={bodyColor} roughness={0.88} flatShading />
        </mesh>

        {/* Eyes */}
        <mesh position={[-0.26, 0.1, 0.46]}>
          <boxGeometry args={[0.09, 0.09, 0.05]} />
          <meshStandardMaterial color="#1f2937" roughness={0.5} />
        </mesh>
        <mesh position={[0.26, 0.1, 0.46]}>
          <boxGeometry args={[0.09, 0.09, 0.05]} />
          <meshStandardMaterial color="#1f2937" roughness={0.5} />
        </mesh>

        {/* Cute rosy cheeks */}
        <mesh position={[-0.36, -0.02, 0.4]}>
          <boxGeometry args={[0.1, 0.06, 0.04]} />
          <meshStandardMaterial color="#f5b3cb" roughness={0.9} />
        </mesh>
        <mesh position={[0.36, -0.02, 0.4]}>
          <boxGeometry args={[0.1, 0.06, 0.04]} />
          <meshStandardMaterial color="#f5b3cb" roughness={0.9} />
        </mesh>

        {/* Tusks */}
        <mesh position={[-0.24, -0.22, 0.52]} rotation={[0.75, -0.15, 0]} castShadow>
          <coneGeometry args={[isBaby ? 0.045 : 0.075, isBaby ? 0.22 : 0.48, 5]} />
          <meshStandardMaterial color="#fff9eb" roughness={0.65} flatShading />
        </mesh>
        <mesh position={[0.24, -0.22, 0.52]} rotation={[0.75, 0.15, 0]} castShadow>
          <coneGeometry args={[isBaby ? 0.045 : 0.075, isBaby ? 0.22 : 0.48, 5]} />
          <meshStandardMaterial color="#fff9eb" roughness={0.65} flatShading />
        </mesh>

        {/* Left Ear */}
        <group ref={leftEarRef} position={[-0.5, 0.06, -0.05]} rotation={[0, 0.22, 0]}>
          <mesh position={[-0.34, -0.06, 0]} castShadow>
            <boxGeometry args={[0.66, 0.82, 0.1]} />
            <meshStandardMaterial color={earColor} roughness={0.88} flatShading />
          </mesh>
          <mesh position={[-0.32, -0.08, 0.055]}>
            <boxGeometry args={[0.42, 0.52, 0.02]} />
            <meshStandardMaterial color={innerEarColor} roughness={0.9} />
          </mesh>
        </group>

        {/* Right Ear */}
        <group ref={rightEarRef} position={[0.5, 0.06, -0.05]} rotation={[0, -0.22, 0]}>
          <mesh position={[0.34, -0.06, 0]} castShadow>
            <boxGeometry args={[0.66, 0.82, 0.1]} />
            <meshStandardMaterial color={earColor} roughness={0.88} flatShading />
          </mesh>
          <mesh position={[0.32, -0.08, 0.055]}>
            <boxGeometry args={[0.42, 0.52, 0.02]} />
            <meshStandardMaterial color={innerEarColor} roughness={0.9} />
          </mesh>
        </group>

        {/* Trunk group */}
        <group ref={trunkRef} position={[0, -0.06, 0.5]}>
          <mesh position={[0, -0.24, 0.1]} rotation={[0.22, 0, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.13, 0.52, 6]} />
            <meshStandardMaterial color={bodyColor} roughness={0.88} flatShading />
          </mesh>
          <mesh position={[0, -0.62, 0.22]} rotation={[0.36, 0, 0]} castShadow>
            <cylinderGeometry args={[0.125, 0.095, 0.44, 6]} />
            <meshStandardMaterial color={bodyColor} roughness={0.88} flatShading />
          </mesh>
          <mesh position={[0, -0.84, 0.36]} rotation={[0.85, 0, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.08, 0.22, 6]} />
            <meshStandardMaterial color={earColor} roughness={0.88} flatShading />
          </mesh>
        </group>
      </group>

      {/* Floating reaction effect when clicked */}
      {emoteText && (
        <Html
          position={[0, 2.75, 0.5]}
          center
          distanceFactor={10}
          wrapperClass="html-pass-through"
          style={{ pointerEvents: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
        >
          <div
            key={emoteKey}
            className="elephant-float-emote"
            style={{
              padding: '4px 12px',
              borderRadius: 999,
              background: 'rgba(255, 252, 248, 0.95)',
              border: '1.5px solid rgba(244, 114, 182, 0.5)',
              color: '#be185d',
              fontSize: 13,
              fontWeight: 800,
              whiteSpace: 'nowrap',
              boxShadow: '0 6px 16px rgba(0, 0, 0, 0.14)',
            }}
          >
            {emoteText}
          </div>
        </Html>
      )}
    </group>
  )
}

export default function ParkElephants() {
  return (
    <group>
      <LowPolyElephant
        id="elephant-mom"
        index={0}
        position={[7.0, 0, 31.0]}
        rotationY={-2.55}
        scale={1.08}
      />
      <LowPolyElephant
        id="elephant-baby"
        index={1}
        position={[9.0, 0, 29.8]}
        rotationY={-2.25}
        scale={0.62}
        isBaby
      />
    </group>
  )
}
