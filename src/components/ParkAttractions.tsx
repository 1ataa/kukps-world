import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import type * as THREE from 'three'
import {
  localPlayerState,
  setLocalEmote,
  setPendingSeatTarget,
} from '../hooks/usePlayerSync'

interface SeatItem {
  id: string
  x: number
  y: number
  z: number
  rotY: number
  label: string
}

const ATTRACTIONS_SEATS: SeatItem[] = [
  // Picnic mats (เสื่อปิกนิก) on the open lawn in front of the pond
  { id: 'mat-1', x: -6.8, y: 0.03, z: -20.6, rotY: 0, label: 'นั่งเสื่อ' },
  { id: 'mat-2', x: -6.8, y: 0.03, z: -26.4, rotY: 0, label: 'นั่งเสื่อ' },
  // Swing seats (ชิงช้า) facing the pond (+Z)
  { id: 'swing-1', x: 6.2, y: 0.22, z: -22.0, rotY: 0, label: 'นั่งชิงช้า' },
  { id: 'swing-2', x: 7.4, y: 0.22, z: -22.0, rotY: 0, label: 'นั่งชิงช้า' },
]

const HORSE_COLORS = ['#fdfaf4', '#f7b2c4', '#fde08d', '#9ec5fe']

function Carousel({ position }: { position: [number, number, number] }) {
  const spinRef = useRef<THREE.Group>(null)
  const horseRefs = useRef<Array<THREE.Group | null>>([])

  useFrame((state, delta) => {
    if (spinRef.current) {
      spinRef.current.rotation.y += Math.min(delta, 0.05) * 0.75
    }
    const t = state.clock.elapsedTime
    horseRefs.current.forEach((horse, i) => {
      if (horse) {
        horse.position.y = 0.85 + Math.sin(t * 2.4 + i * 1.57) * 0.16
      }
    })
  })

  return (
    <group position={position}>
      {/* Static base step */}
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[3.1, 3.3, 0.24, 12]} />
        <meshStandardMaterial color="#f5e6c8" roughness={0.88} flatShading />
      </mesh>

      {/* Spinning deck + roof + horses */}
      <group ref={spinRef}>
        <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.75, 2.85, 0.16, 12]} />
          <meshStandardMaterial color="#fdf6ec" roughness={0.85} flatShading />
        </mesh>

        {/* Center golden pole */}
        <mesh position={[0, 1.8, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.3, 3.0, 8]} />
          <meshStandardMaterial color="#f0cf75" roughness={0.35} metalness={0.45} flatShading />
        </mesh>

        {/* Scalloped pastel roof cone */}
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

        {/* 4 cute bobbing carousel horses */}
        {HORSE_COLORS.map((color, i) => {
          const ang = (i / 4) * Math.PI * 2
          const px = Math.cos(ang) * 1.85
          const pz = Math.sin(ang) * 1.85
          return (
            <group key={i} position={[px, 0, pz]} rotation={[0, -ang, 0]}>
              {/* Pole */}
              <mesh position={[0, 1.6, 0]}>
                <cylinderGeometry args={[0.045, 0.045, 2.6, 5]} />
                <meshStandardMaterial color="#e8c468" roughness={0.35} metalness={0.4} />
              </mesh>
              {/* Horse body */}
              <group
                ref={(el) => {
                  horseRefs.current[i] = el
                }}
                position={[0, 0.85, 0]}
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
  )
}

function PicnicMat({ position, matColor }: { position: [number, number, number]; matColor: string }) {
  return (
    <group position={position}>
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
      {/* Cute picnic basket */}
      <mesh position={[0.75, 0.18, -0.55]} castShadow>
        <boxGeometry args={[0.48, 0.28, 0.36]} />
        <meshStandardMaterial color="#c99162" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0.75, 0.36, -0.55]}>
        <torusGeometry args={[0.16, 0.025, 5, 10, Math.PI]} />
        <meshStandardMaterial color="#8f6b50" roughness={0.9} />
      </mesh>
    </group>
  )
}

function SwingSet({ position }: { position: [number, number, number] }) {
  const swing1Ref = useRef<THREE.Group>(null)
  const swing2Ref = useRef<THREE.Group>(null)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (swing1Ref.current) swing1Ref.current.rotation.x = Math.sin(t * 1.45) * 0.22
    if (swing2Ref.current) swing2Ref.current.rotation.x = Math.sin(t * 1.45 + 1.8) * 0.18
  })

  return (
    <group position={position}>
      {/* Top crossbar */}
      <mesh position={[0, 2.55, 0]} castShadow>
        <boxGeometry args={[3.4, 0.16, 0.16]} />
        <meshStandardMaterial color="#a67c52" roughness={0.88} flatShading />
      </mesh>
      {/* Left A-frame */}
      <mesh position={[-1.5, 1.28, -0.55]} rotation={[0.24, 0, 0]} castShadow>
        <boxGeometry args={[0.14, 2.7, 0.14]} />
        <meshStandardMaterial color="#8f6b50" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[-1.5, 1.28, 0.55]} rotation={[-0.24, 0, 0]} castShadow>
        <boxGeometry args={[0.14, 2.7, 0.14]} />
        <meshStandardMaterial color="#8f6b50" roughness={0.9} flatShading />
      </mesh>
      {/* Right A-frame */}
      <mesh position={[1.5, 1.28, -0.55]} rotation={[0.24, 0, 0]} castShadow>
        <boxGeometry args={[0.14, 2.7, 0.14]} />
        <meshStandardMaterial color="#8f6b50" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[1.5, 1.28, 0.55]} rotation={[-0.24, 0, 0]} castShadow>
        <boxGeometry args={[0.14, 2.7, 0.14]} />
        <meshStandardMaterial color="#8f6b50" roughness={0.9} flatShading />
      </mesh>

      {/* Two swinging seats */}
      {[
        { x: -0.6, ref: swing1Ref },
        { x: 0.6, ref: swing2Ref },
      ].map(({ x, ref }, i) => (
        <group key={i} ref={ref} position={[x, 2.5, 0]}>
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
  )
}

export default function ParkAttractions() {
  const [nearest, setNearest] = useState<SeatItem | null>(null)
  const nearestRef = useRef<SeatItem | null>(null)

  useFrame(() => {
    let closest: SeatItem | null = null
    let bestDist = 2.4
    for (const s of ATTRACTIONS_SEATS) {
      const dx = localPlayerState.x - s.x
      const dz = localPlayerState.z - s.z
      const dist = Math.sqrt(dx * dx + dz * dz)
      if (dist < bestDist) {
        bestDist = dist
        closest = s
      }
    }
    if (closest?.id !== nearestRef.current?.id) {
      nearestRef.current = closest
      setNearest(closest)
    }
  })

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.code !== 'KeyE') return
      const seat = nearestRef.current
      if (!seat) return

      if (localPlayerState.emote === 'sit') {
        setLocalEmote('idle')
        setPendingSeatTarget(null)
        return
      }
      setPendingSeatTarget({ x: seat.x, y: seat.y, z: seat.z, rotationY: seat.rotY })
      setLocalEmote('sit')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <group>
      <Carousel position={[0, 0, -24.5]} />
      <SwingSet position={[6.8, 0, -22.0]} />
      <PicnicMat position={[-6.8, 0, -20.6]} matColor="#f7b2c4" />
      <PicnicMat position={[-6.8, 0, -26.4]} matColor="#9cd198" />

      {nearest && (
        <Html position={[nearest.x, nearest.y + 1.35, nearest.z]} center distanceFactor={10}>
          <div
            style={{
              width: 'max-content',
              padding: '3px 10px',
              borderRadius: 999,
              background: 'rgba(255, 255, 255, 0.92)',
              border: '1px solid rgba(5, 150, 105, 0.35)',
              color: '#059669',
              fontSize: 12,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.12)',
              pointerEvents: 'none',
            }}
          >
            [E] {localPlayerState.emote === 'sit' ? 'ลุก' : nearest.label}
          </div>
        </Html>
      )}
    </group>
  )
}
