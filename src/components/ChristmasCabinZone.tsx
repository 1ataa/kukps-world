import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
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
  useLocalOccupied,
} from '../hooks/usePlayerSync'
import { useAppSettings } from '../hooks/useAppSettings'

// Zone behind the two notice boards ([-3.0, 0, 31.2] and [2.4, 0, 31.2]), open walkway toward +Z
const CABIN_POS: [number, number, number] = [0, 0, 48.2]
const CAMPFIRE_POS: [number, number, number] = [0, 0, 41.2]
const TREE_POS: [number, number, number] = [6.8, 0, 44.0]

interface LogSeat {
  id: string
  x: number
  z: number
  rotY: number
}

// 4 sittable logs arranged in a welcoming half-circle facing the campfire (leaving front open toward notice boards)
const CAMPFIRE_LOGS: LogSeat[] = [
  { id: 'campfire_log_0', x: -2.45, z: 40.35, rotY: Math.atan2(CAMPFIRE_POS[0] - -2.45, CAMPFIRE_POS[2] - 40.35) },
  { id: 'campfire_log_1', x: -1.85, z: 42.95, rotY: Math.atan2(CAMPFIRE_POS[0] - -1.85, CAMPFIRE_POS[2] - 42.95) },
  { id: 'campfire_log_2', x: 1.85, z: 42.95, rotY: Math.atan2(CAMPFIRE_POS[0] - 1.85, CAMPFIRE_POS[2] - 42.95) },
  { id: 'campfire_log_3', x: 2.45, z: 40.35, rotY: Math.atan2(CAMPFIRE_POS[0] - 2.45, CAMPFIRE_POS[2] - 40.35) },
]

interface PineDef {
  pos: [number, number, number]
  scale: number
  colorIdx: number
  snowCap: boolean
  tiers: 3 | 4
  collide: boolean
}

const PINE_COLORS = ['#1b4332', '#2d6a4f', '#1e4d3a', '#386b4f']

// 30 layered low-poly pines enclosing back & sides (front walkway from notice boards stays wide open)
const PINE_TREES: PineDef[] = [
  // Inner perimeter (collidable)
  { pos: [-9.2, 0, 39.8], scale: 1.05, colorIdx: 1, snowCap: true, tiers: 3, collide: true },
  { pos: [-10.8, 0, 43.2], scale: 1.28, colorIdx: 0, snowCap: true, tiers: 4, collide: true },
  { pos: [-11.0, 0, 47.0], scale: 1.38, colorIdx: 2, snowCap: true, tiers: 4, collide: true },
  { pos: [-8.8, 0, 50.8], scale: 1.22, colorIdx: 1, snowCap: false, tiers: 3, collide: true },
  { pos: [-5.2, 0, 52.8], scale: 1.42, colorIdx: 0, snowCap: true, tiers: 4, collide: true },
  { pos: [-0.8, 0, 53.5], scale: 1.25, colorIdx: 3, snowCap: true, tiers: 3, collide: true },
  { pos: [4.0, 0, 53.0], scale: 1.38, colorIdx: 0, snowCap: true, tiers: 4, collide: true },
  { pos: [8.8, 0, 51.2], scale: 1.28, colorIdx: 1, snowCap: true, tiers: 4, collide: true },
  { pos: [11.6, 0, 47.8], scale: 1.45, colorIdx: 2, snowCap: true, tiers: 4, collide: true },
  { pos: [11.8, 0, 43.8], scale: 1.22, colorIdx: 0, snowCap: true, tiers: 3, collide: true },
  { pos: [10.4, 0, 40.0], scale: 1.02, colorIdx: 3, snowCap: true, tiers: 3, collide: true },
  { pos: [-6.6, 0, 37.8], scale: 0.9, colorIdx: 1, snowCap: true, tiers: 3, collide: true },

  // Mid & outer forest layer (visual depth, no collider needed)
  { pos: [-13.4, 0, 40.6], scale: 1.48, colorIdx: 0, snowCap: true, tiers: 4, collide: false },
  { pos: [-14.2, 0, 45.2], scale: 1.65, colorIdx: 2, snowCap: false, tiers: 4, collide: false },
  { pos: [-13.6, 0, 49.8], scale: 1.56, colorIdx: 1, snowCap: true, tiers: 4, collide: false },
  { pos: [-11.5, 0, 53.4], scale: 1.72, colorIdx: 0, snowCap: true, tiers: 4, collide: false },
  { pos: [-8.0, 0, 55.4], scale: 1.6, colorIdx: 3, snowCap: true, tiers: 4, collide: false },
  { pos: [-3.2, 0, 56.2], scale: 1.78, colorIdx: 2, snowCap: true, tiers: 4, collide: false },
  { pos: [1.6, 0, 56.6], scale: 1.55, colorIdx: 0, snowCap: false, tiers: 4, collide: false },
  { pos: [6.4, 0, 56.0], scale: 1.82, colorIdx: 1, snowCap: true, tiers: 4, collide: false },
  { pos: [11.2, 0, 54.4], scale: 1.64, colorIdx: 0, snowCap: true, tiers: 4, collide: false },
  { pos: [14.2, 0, 50.6], scale: 1.58, colorIdx: 2, snowCap: true, tiers: 4, collide: false },
  { pos: [14.8, 0, 46.2], scale: 1.7, colorIdx: 0, snowCap: false, tiers: 4, collide: false },
  { pos: [14.4, 0, 41.8], scale: 1.46, colorIdx: 3, snowCap: true, tiers: 4, collide: false },
  { pos: [12.8, 0, 38.4], scale: 1.18, colorIdx: 1, snowCap: true, tiers: 3, collide: false },
  { pos: [-12.0, 0, 37.6], scale: 1.15, colorIdx: 2, snowCap: false, tiers: 3, collide: false },
  { pos: [-16.2, 0, 47.6], scale: 1.38, colorIdx: 1, snowCap: true, tiers: 3, collide: false },
  { pos: [16.8, 0, 48.4], scale: 1.42, colorIdx: 2, snowCap: true, tiers: 3, collide: false },
  { pos: [-9.8, 0, 57.2], scale: 1.28, colorIdx: 0, snowCap: true, tiers: 3, collide: false },
  { pos: [9.0, 0, 57.6], scale: 1.35, colorIdx: 3, snowCap: true, tiers: 3, collide: false },
]

// Shared lightweight geometries & materials for smooth mobile/iPad Safari FPS
const PINE_TRUNK_GEO = new THREE.CylinderGeometry(0.17, 0.27, 1.4, 6)
const PINE_CONE_1_GEO = new THREE.ConeGeometry(1.5, 2.0, 6)
const PINE_CONE_2_GEO = new THREE.ConeGeometry(1.18, 1.85, 6)
const PINE_CONE_3_GEO = new THREE.ConeGeometry(0.84, 1.55, 6)
const PINE_CONE_4_GEO = new THREE.ConeGeometry(0.56, 1.25, 6)
const PINE_TRUNK_MAT = new THREE.MeshStandardMaterial({ color: '#6e492c', roughness: 0.92, flatShading: true })
const PINE_SNOW_MAT = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.88, flatShading: true })
const PINE_GREEN_MATS = PINE_COLORS.map(
  (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88, flatShading: true }),
)

// Static circle/box collision helper (inner zone only)
const STATIC_CIRCLES: Array<{ x: number; z: number; r: number }> = [
  { x: CAMPFIRE_POS[0], z: CAMPFIRE_POS[2], r: 1.05 },
  { x: TREE_POS[0], z: TREE_POS[2], r: 1.95 },
  ...PINE_TREES.filter((p) => p.collide).map((p) => ({
    x: p.pos[0],
    z: p.pos[2],
    r: 0.82 * p.scale,
  })),
]

export function isBlockedByChristmasZone(x: number, z: number): boolean {
  // Cabin footprint including porch
  if (Math.abs(x - CABIN_POS[0]) < 3.55 && Math.abs(z - CABIN_POS[2]) < 3.0) {
    return true
  }
  for (const c of STATIC_CIRCLES) {
    if (Math.hypot(x - c.x, z - c.z) < c.r) return true
  }
  return false
}

function PineTree({ pos, scale, colorIdx, snowCap, tiers, collide }: PineDef) {
  const mat = PINE_GREEN_MATS[colorIdx % PINE_GREEN_MATS.length]
  // Outer decorative backdrop trees skip shadow map rendering to save mobile GPU fill-rate
  const casts = collide
  return (
    <group position={pos} scale={scale}>
      <mesh geometry={PINE_TRUNK_GEO} material={PINE_TRUNK_MAT} position={[0, 0.7, 0]} castShadow={casts} receiveShadow />
      <mesh geometry={PINE_CONE_1_GEO} material={mat} position={[0, 1.8, 0]} castShadow={casts} receiveShadow />
      <mesh geometry={PINE_CONE_2_GEO} material={mat} position={[0, 2.95, 0]} castShadow={casts} receiveShadow />
      <mesh
        geometry={PINE_CONE_3_GEO}
        material={tiers === 3 && snowCap ? PINE_SNOW_MAT : mat}
        position={[0, 3.95, 0]}
        castShadow={casts}
        receiveShadow
      />
      {tiers === 4 && (
        <mesh
          geometry={PINE_CONE_4_GEO}
          material={snowCap ? PINE_SNOW_MAT : mat}
          position={[0, 4.82, 0]}
          castShadow={casts}
        />
      )}
    </group>
  )
}

function GrandChristmasTree() {
  const { timeOfDay } = useAppSettings()
  const isLit = timeOfDay !== 'day'
  const fairyMeshRef = useRef<THREE.InstancedMesh>(null)
  const baubleMeshRef = useRef<THREE.InstancedMesh>(null)
  const starRef = useRef<THREE.Group>(null)
  const haloRef = useRef<THREE.Mesh>(null)
  const fairyLastUpdateRef = useRef(0)

  const tiers = useMemo(
    () => [
      { y: 1.55, r: 2.55, h: 1.7, seg: 10, rot: 0.0, color: '#14532d' },
      { y: 2.55, r: 2.2, h: 1.6, seg: 9, rot: 0.35, color: '#166534' },
      { y: 3.48, r: 1.88, h: 1.55, seg: 10, rot: 0.12, color: '#15803d' },
      { y: 4.35, r: 1.52, h: 1.48, seg: 9, rot: 0.45, color: '#14532d' },
      { y: 5.15, r: 1.18, h: 1.38, seg: 8, rot: 0.2, color: '#166534' },
      { y: 5.88, r: 0.84, h: 1.25, seg: 8, rot: 0.55, color: '#15803d' },
      { y: 6.55, r: 0.5, h: 1.15, seg: 8, rot: 0.05, color: '#16a34a' },
    ],
    [],
  )

  // Two low-segment spiral ribbon garlands (gold & red)
  const { goldGarlandGeo, redGarlandGeo } = useMemo(() => {
    const makeSpiral = (phase: number) => {
      const pts: THREE.Vector3[] = []
      const steps = 32
      for (let i = 0; i <= steps; i++) {
        const t = i / steps
        const y = 1.05 + t * 5.65
        const radius = (1 - t * 0.88) * 2.52
        const ang = t * Math.PI * 6.5 + phase
        pts.push(new THREE.Vector3(Math.cos(ang) * radius, y, Math.sin(ang) * radius))
      }
      const curve = new THREE.CatmullRomCurve3(pts)
      return new THREE.TubeGeometry(curve, 44, 0.055, 5, false)
    }
    return { goldGarlandGeo: makeSpiral(0), redGarlandGeo: makeSpiral(Math.PI) }
  }, [])

  useEffect(() => {
    return () => {
      goldGarlandGeo.dispose()
      redGarlandGeo.dispose()
    }
  }, [goldGarlandGeo, redGarlandGeo])

  // ~34 metallic baubles spread evenly across all tiers
  const baubles = useMemo(() => {
    const palette = ['#dc2626', '#facc15', '#e2e8f0', '#0284c7', '#be123c', '#f59e0b']
    const list: Array<{ pos: [number, number, number]; r: number; color: string }> = []
    tiers.forEach((tier, ti) => {
      const count = Math.max(3, 7 - ti)
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + ti * 0.72
        const rad = tier.r * 0.88
        list.push({
          pos: [Math.cos(ang) * rad, tier.y - tier.h * 0.34, Math.sin(ang) * rad],
          r: ti < 3 ? 0.145 : 0.115,
          color: palette[(ti * 5 + i * 2) % palette.length],
        })
      }
    })
    return list
  }, [tiers])

  // 54 twinkling fairy lights rendered with a single InstancedMesh
  const fairyLights = useMemo(() => {
    const colors = ['#fef08a', '#f87171', '#4ade80', '#7dd3fc', '#ffffff', '#fbbf24']
    const list: Array<{ pos: THREE.Vector3; baseColor: THREE.Color; phase: number }> = []
    const count = 54
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1)
      const y = 1.0 + t * 5.75
      const r = (1 - t * 0.86) * 2.55
      const ang = t * Math.PI * 10.5
      list.push({
        pos: new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r),
        baseColor: new THREE.Color(colors[i % colors.length]),
        phase: i * 0.65,
      })
    }
    return list
  }, [])

  const dummy = useMemo(() => new THREE.Object3D(), [])
  const tmpColor = useMemo(() => new THREE.Color(), [])

  useEffect(() => {
    const mesh = baubleMeshRef.current
    if (!mesh) return
    baubles.forEach((b, i) => {
      dummy.position.set(b.pos[0], b.pos[1], b.pos[2])
      dummy.rotation.set(0, 0, 0)
      dummy.scale.setScalar(b.r)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      tmpColor.set(b.color)
      mesh.setColorAt(i, tmpColor)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [baubles, dummy, tmpColor])

  useEffect(() => {
    const mesh = fairyMeshRef.current
    if (!mesh) return
    fairyLights.forEach((f, i) => {
      dummy.position.copy(f.pos)
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, f.baseColor)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [dummy, fairyLights])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const mesh = fairyMeshRef.current
    if (mesh && t - fairyLastUpdateRef.current >= 0.05) {
      fairyLastUpdateRef.current = t
      fairyLights.forEach((f, i) => {
        const twinkle = 0.58 + 0.42 * Math.sin(t * 3.1 + f.phase)
        tmpColor.copy(f.baseColor).multiplyScalar(twinkle * 1.45)
        mesh.setColorAt(i, tmpColor)
      })
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    if (starRef.current) {
      starRef.current.rotation.y = t * 0.55
    }
    if (haloRef.current) {
      const pulse = 1 + Math.sin(t * 2.1) * 0.12
      haloRef.current.scale.setScalar(pulse)
    }
  })

  const gifts: Array<{
    pos: [number, number, number]
    size: [number, number, number]
    box: string
    ribbon: string
    rot: number
  }> = [
    { pos: [-1.75, 0.34, 1.35], size: [0.68, 0.68, 0.68], box: '#dc2626', ribbon: '#fef08a', rot: 0.25 },
    { pos: [-0.88, 0.26, 1.85], size: [0.58, 0.52, 0.58], box: '#0284c7', ribbon: '#ffffff', rot: -0.35 },
    { pos: [0.18, 0.3, 2.02], size: [0.64, 0.6, 0.56], box: '#16a34a', ribbon: '#ef4444', rot: 0.18 },
    { pos: [1.18, 0.24, 1.72], size: [0.52, 0.48, 0.52], box: '#a855f7', ribbon: '#fde047', rot: -0.2 },
    { pos: [1.92, 0.32, 0.92], size: [0.62, 0.64, 0.62], box: '#f59e0b', ribbon: '#ffffff', rot: 0.48 },
    { pos: [2.05, 0.22, -0.38], size: [0.48, 0.44, 0.5], box: '#ec4899', ribbon: '#fef08a', rot: -0.42 },
    { pos: [1.35, 0.3, -1.55], size: [0.6, 0.6, 0.6], box: '#2563eb', ribbon: '#fde047', rot: 0.32 },
    { pos: [-0.15, 0.26, -1.92], size: [0.56, 0.52, 0.56], box: '#ef4444', ribbon: '#ffffff', rot: -0.1 },
    { pos: [-1.42, 0.28, -1.35], size: [0.58, 0.56, 0.52], box: '#10b981', ribbon: '#fde047', rot: 0.6 },
    { pos: [-2.12, 0.22, 0.1], size: [0.5, 0.44, 0.5], box: '#f97316', ribbon: '#ffffff', rot: -0.28 },
  ]

  return (
    <group position={TREE_POS}>
      {/* Single soft warm light near tree (sunset/night only, no shadow map) */}
      {isLit && (
        <pointLight
          position={[0, 3.6, 1.4]}
          color="#fde68a"
          intensity={1.35}
          distance={8.5}
          decay={2}
          castShadow={false}
        />
      )}

      {/* Red & gold tree skirt */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
        <circleGeometry args={[2.55, 16]} />
        <meshStandardMaterial color="#b91c1c" roughness={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
        <ringGeometry args={[2.35, 2.6, 16]} />
        <meshStandardMaterial color="#facc15" roughness={0.45} metalness={0.4} />
      </mesh>

      {/* Solid trunk */}
      <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.36, 0.52, 1.3, 7]} />
        <meshStandardMaterial color="#6b4423" roughness={0.92} flatShading />
      </mesh>

      {/* 7 layered bushy tiers with crisp snow dusting rims */}
      {tiers.map((tier, idx) => (
        <group key={idx} position={[0, tier.y, 0]} rotation={[0, tier.rot, 0]}>
          <mesh castShadow receiveShadow>
            <coneGeometry args={[tier.r, tier.h, tier.seg]} />
            <meshStandardMaterial color={tier.color} roughness={0.86} flatShading />
          </mesh>
          <mesh position={[0, -tier.h * 0.42, 0]}>
            <cylinderGeometry args={[tier.r * 0.96, tier.r * 1.03, 0.12, tier.seg]} />
            <meshStandardMaterial color="#eef6fb" roughness={0.92} flatShading />
          </mesh>
        </group>
      ))}

      {/* Dual spiral ribbon garlands */}
      <mesh geometry={goldGarlandGeo}>
        <meshStandardMaterial color="#fbbf24" roughness={0.28} metalness={0.7} />
      </mesh>
      <mesh geometry={redGarlandGeo}>
        <meshStandardMaterial color="#dc2626" roughness={0.38} metalness={0.45} />
      </mesh>

      {/* Metallic baubles (single InstancedMesh) */}
      <instancedMesh ref={baubleMeshRef} args={[undefined, undefined, baubles.length]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial color="#ffffff" roughness={0.22} metalness={0.75} />
      </instancedMesh>

      {/* Twinkling fairy lights (single InstancedMesh) */}
      <instancedMesh ref={fairyMeshRef} args={[undefined, undefined, fairyLights.length]}>
        <sphereGeometry args={[0.075, 6, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* Double-intersecting 3D golden star + breathing halo */}
      <group ref={starRef} position={[0, 7.38, 0]}>
        <mesh rotation={[0, 0, 0]}>
          <octahedronGeometry args={[0.48, 0]} />
          <meshStandardMaterial
            color="#fde047"
            emissive="#fbbf24"
            emissiveIntensity={1.2}
            roughness={0.2}
            metalness={0.6}
          />
        </mesh>
        <mesh rotation={[Math.PI / 4, Math.PI / 4, 0]}>
          <octahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#f59e0b"
            emissiveIntensity={1.0}
            roughness={0.25}
            metalness={0.55}
          />
        </mesh>
      </group>
      <mesh ref={haloRef} position={[0, 7.38, 0]}>
        <sphereGeometry args={[0.72, 10, 10]} />
        <meshBasicMaterial color="#fef08a" transparent opacity={0.22} depthWrite={false} />
      </mesh>

      {/* 10 wrapped gift boxes with ribbons & top bow */}
      {gifts.map((g, i) => (
        <group key={i} position={g.pos} rotation={[0, g.rot, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={g.size} />
            <meshStandardMaterial color={g.box} roughness={0.74} flatShading />
          </mesh>
          <mesh>
            <boxGeometry args={[g.size[0] + 0.03, g.size[1] + 0.02, 0.085]} />
            <meshStandardMaterial color={g.ribbon} roughness={0.4} metalness={0.2} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.085, g.size[1] + 0.02, g.size[2] + 0.03]} />
            <meshStandardMaterial color={g.ribbon} roughness={0.4} metalness={0.2} />
          </mesh>
          <mesh position={[0, g.size[1] / 2 + 0.06, 0]}>
            <octahedronGeometry args={[0.1, 0]} />
            <meshStandardMaterial color={g.ribbon} roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function CozyCabin() {
  const { timeOfDay } = useAppSettings()
  const isNight = timeOfDay === 'night'
  const isLit = timeOfDay !== 'day'
  const winEmissive = isNight ? 1.85 : isLit ? 1.4 : 1.05
  const smokeRefs = useRef<Array<THREE.Mesh | null>>([])
  const lightColors = ['#fde047', '#ef4444', '#22c55e', '#fbbf24']

  // Solid triangular gable infill matching wall width (5.8) & roof slope (angle = 0.56 rad)
  const gableGeo = useMemo(() => {
    const shape = new THREE.Shape()
    const halfW = 2.94
    const peakH = 1.92
    shape.moveTo(-halfW, 0)
    shape.lineTo(halfW, 0)
    shape.lineTo(0, peakH)
    shape.closePath()
    return new THREE.ExtrudeGeometry(shape, { depth: 4.02, bevelEnabled: false })
  }, [])

  useEffect(() => {
    return () => {
      gableGeo.dispose()
    }
  }, [gableGeo])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    smokeRefs.current.forEach((puff, i) => {
      if (!puff) return
      const cycle = ((t * 0.28 + i * 0.25) % 1)
      puff.position.y = 5.2 + cycle * 2.5
      puff.position.x = 1.95 + Math.sin(t * 1.1 + i * 1.6) * 0.22 + cycle * 0.4
      const scale = 0.22 + cycle * 0.62
      puff.scale.setScalar(scale)
      const mat = puff.material as THREE.MeshStandardMaterial
      mat.opacity = (1 - cycle) * 0.48
    })
  })

  return (
    <group position={CABIN_POS} rotation={[0, Math.PI, 0]}>
      {/* Raised stone foundation */}
      <mesh position={[0, 0.2, 0.1]} castShadow receiveShadow>
        <boxGeometry args={[6.5, 0.4, 5.4]} />
        <meshStandardMaterial color="#78716c" roughness={0.94} flatShading />
      </mesh>
      {/* Wooden porch deck */}
      <mesh position={[0, 0.42, 0.65]} castShadow receiveShadow>
        <boxGeometry args={[6.6, 0.14, 5.6]} />
        <meshStandardMaterial color="#8d6242" roughness={0.9} flatShading />
      </mesh>
      {/* Porch front steps */}
      <mesh position={[0, 0.24, 3.65]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.2, 0.55]} />
        <meshStandardMaterial color="#7c5030" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 0.1, 4.05]} castShadow receiveShadow>
        <boxGeometry args={[2.4, 0.2, 0.45]} />
        <meshStandardMaterial color="#6e492c" roughness={0.92} flatShading />
      </mesh>

      {/* Main timber cabin walls */}
      <mesh position={[0, 1.85, -0.35]} castShadow receiveShadow>
        <boxGeometry args={[5.8, 2.75, 4.0]} />
        <meshStandardMaterial color="#a66f42" roughness={0.9} flatShading />
      </mesh>
      {/* Solid front & back gable triangle wall infill (eliminates sky gap under roof) */}
      <mesh geometry={gableGeo} position={[0, 3.18, -2.36]} castShadow receiveShadow>
        <meshStandardMaterial color="#a66f42" roughness={0.9} flatShading />
      </mesh>
      {/* Dark timber ridge beam & front gable collar trim */}
      <mesh position={[0, 5.02, -0.35]} castShadow>
        <boxGeometry args={[0.28, 0.24, 5.06]} />
        <meshStandardMaterial color="#5c3a21" roughness={0.92} flatShading />
      </mesh>
      {/* Corner timber frame beams */}
      {[
        [-2.88, 1.85, 1.62],
        [2.88, 1.85, 1.62],
        [-2.88, 1.85, -2.32],
        [2.88, 1.85, -2.32],
      ].map(([bx, by, bz], i) => (
        <mesh key={i} position={[bx, by, bz]} castShadow>
          <boxGeometry args={[0.26, 2.86, 0.26]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.92} flatShading />
        </mesh>
      ))}
      {/* Horizontal trim bands */}
      <mesh position={[0, 0.85, 1.68]}>
        <boxGeometry args={[6.0, 0.16, 0.14]} />
        <meshStandardMaterial color="#5c3a21" roughness={0.92} flatShading />
      </mesh>
      <mesh position={[0, 3.16, 1.68]}>
        <boxGeometry args={[6.0, 0.16, 0.14]} />
        <meshStandardMaterial color="#5c3a21" roughness={0.92} flatShading />
      </mesh>

      {/* Porch posts & railings */}
      {[-3.05, -1.25, 1.25, 3.05].map((px) => (
        <mesh key={px} position={[px, 1.48, 3.22]} castShadow>
          <boxGeometry args={[0.18, 2.1, 0.18]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.9} flatShading />
        </mesh>
      ))}
      {/* Left & right porch rails */}
      {[-2.15, 2.15].map((rx) => (
        <mesh key={rx} position={[rx, 1.12, 3.22]} castShadow>
          <boxGeometry args={[1.65, 0.12, 0.12]} />
          <meshStandardMaterial color="#7c5030" roughness={0.9} flatShading />
        </mesh>
      ))}
      {/* Porch awning roof dusted with snow */}
      <mesh position={[0, 2.68, 2.6]} rotation={[0.26, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.6, 0.18, 2.0]} />
        <meshStandardMaterial color="#7b341e" roughness={0.86} flatShading />
      </mesh>
      <mesh position={[0, 2.81, 2.6]} rotation={[0.26, 0, 0]} receiveShadow>
        <boxGeometry args={[6.55, 0.12, 1.95]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.94} flatShading />
      </mesh>

      {/* Overhanging gable roof slopes */}
      <mesh position={[-1.7, 3.92, -0.35]} rotation={[0, 0, 0.56]} castShadow receiveShadow>
        <boxGeometry args={[4.25, 0.26, 5.05]} />
        <meshStandardMaterial color="#7b341e" roughness={0.86} flatShading />
      </mesh>
      <mesh position={[1.7, 3.92, -0.35]} rotation={[0, 0, -0.56]} castShadow receiveShadow>
        <boxGeometry args={[4.25, 0.26, 5.05]} />
        <meshStandardMaterial color="#7b341e" roughness={0.86} flatShading />
      </mesh>
      {/* Thick snow layer on roof slopes */}
      <mesh position={[-1.7, 4.12, -0.35]} rotation={[0, 0, 0.56]} receiveShadow>
        <boxGeometry args={[4.15, 0.18, 4.95]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.94} flatShading />
      </mesh>
      <mesh position={[1.7, 4.12, -0.35]} rotation={[0, 0, -0.56]} receiveShadow>
        <boxGeometry args={[4.15, 0.18, 4.95]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.94} flatShading />
      </mesh>
      {/* Snow ridge cap */}
      <mesh position={[0, 5.15, -0.35]}>
        <boxGeometry args={[0.55, 0.24, 5.0]} />
        <meshStandardMaterial color="#ffffff" roughness={0.92} flatShading />
      </mesh>

      {/* Icicles along front porch awning eave */}
      {Array.from({ length: 10 }).map((_, i) => (
        <mesh key={i} position={[-2.75 + i * 0.61, 2.34, 3.45]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.06, i % 2 === 0 ? 0.34 : 0.22, 4]} />
          <meshStandardMaterial color="#e0f2fe" transparent opacity={0.82} roughness={0.18} />
        </mesh>
      ))}

      {/* Stacked stone chimney */}
      <group position={[1.95, 0, -0.95]}>
        <mesh position={[0, 4.15, 0]} castShadow>
          <boxGeometry args={[0.88, 1.85, 0.88]} />
          <meshStandardMaterial color="#78716c" roughness={0.92} flatShading />
        </mesh>
        <mesh position={[0, 4.65, 0]}>
          <boxGeometry args={[0.98, 0.22, 0.98]} />
          <meshStandardMaterial color="#a8a29e" roughness={0.92} flatShading />
        </mesh>
        <mesh position={[0, 5.12, 0]}>
          <boxGeometry args={[1.05, 0.16, 1.05]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.94} flatShading />
        </mesh>
      </group>

      {/* Animated drifting low-poly smoke puffs (no heavy particle system) */}
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            smokeRefs.current[i] = el
          }}
          position={[1.95, 5.3 + i * 0.6, -0.95]}
        >
          <dodecahedronGeometry args={[0.5, 0]} />
          <meshStandardMaterial color="#f8fafc" transparent opacity={0.4} roughness={1} depthWrite={false} />
        </mesh>
      ))}

      {/* Wooden front door with brass knob & wreath */}
      <mesh position={[0, 1.38, 1.67]} castShadow>
        <boxGeometry args={[1.18, 1.82, 0.12]} />
        <meshStandardMaterial color="#4a2c17" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0.38, 1.32, 1.75]}>
        <sphereGeometry args={[0.075, 6, 6]} />
        <meshStandardMaterial color="#fbbf24" roughness={0.3} metalness={0.75} />
      </mesh>
      <mesh position={[0, 1.88, 1.77]}>
        <torusGeometry args={[0.26, 0.065, 6, 12]} />
        <meshStandardMaterial color="#15803d" roughness={0.85} flatShading />
      </mesh>
      <mesh position={[0, 2.12, 1.8]}>
        <boxGeometry args={[0.18, 0.12, 0.07]} />
        <meshStandardMaterial color="#dc2626" emissive="#991b1b" emissiveIntensity={0.3} />
      </mesh>

      {/* Two hanging porch lanterns */}
      {[-1.25, 1.25].map((lx) => (
        <group key={lx} position={[lx, 2.25, 3.22]}>
          <mesh>
            <boxGeometry args={[0.18, 0.24, 0.18]} />
            <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={1.35} />
          </mesh>
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[0.24, 0.06, 0.24]} />
            <meshStandardMaterial color="#374151" />
          </mesh>
        </group>
      ))}

      {/* Mullioned warm glowing windows with shutters, snow box & subtle halo */}
      {[-1.85, 1.85].map((wx) => (
        <group key={wx} position={[wx, 1.88, 1.67]}>
          <mesh>
            <boxGeometry args={[1.1, 0.96, 0.1]} />
            <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={winEmissive} />
          </mesh>
          {/* Soft translucent warm glow halo */}
          <mesh position={[0, 0, 0.09]}>
            <planeGeometry args={[1.45, 1.25]} />
            <meshBasicMaterial color="#fde68a" transparent opacity={isNight ? 0.3 : isLit ? 0.24 : 0.14} depthWrite={false} />
          </mesh>
          {/* Mullions */}
          <mesh position={[0, 0, 0.06]}>
            <boxGeometry args={[1.18, 0.075, 0.06]} />
            <meshStandardMaterial color="#5c3a21" />
          </mesh>
          <mesh position={[0, 0, 0.06]}>
            <boxGeometry args={[0.075, 1.04, 0.06]} />
            <meshStandardMaterial color="#5c3a21" />
          </mesh>
          {/* Shutters */}
          <mesh position={[-0.68, 0, 0.04]} castShadow>
            <boxGeometry args={[0.24, 1.0, 0.07]} />
            <meshStandardMaterial color="#166534" roughness={0.85} flatShading />
          </mesh>
          <mesh position={[0.68, 0, 0.04]} castShadow>
            <boxGeometry args={[0.24, 1.0, 0.07]} />
            <meshStandardMaterial color="#166534" roughness={0.85} flatShading />
          </mesh>
          {/* Snowy window sill box */}
          <mesh position={[0, -0.54, 0.14]} castShadow>
            <boxGeometry args={[1.22, 0.16, 0.28]} />
            <meshStandardMaterial color="#6e492c" roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0, -0.44, 0.14]}>
            <boxGeometry args={[1.16, 0.08, 0.24]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.94} />
          </mesh>
        </group>
      ))}

      {/* Fairy lights along porch awning eave */}
      {Array.from({ length: 11 }).map((_, i) => {
        const lx = -2.9 + i * 0.58
        const c = lightColors[i % lightColors.length]
        return (
          <mesh key={i} position={[lx, 2.48, 3.55]}>
            <sphereGeometry args={[0.075, 6, 6]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={1.0} />
          </mesh>
        )
      })}
    </group>
  )
}

function CampfireAndLogs() {
  const { isPhotoMode, timeOfDay } = useAppSettings()
  const isLit = timeOfDay !== 'day'
  const isOccupied = useLocalOccupied()
  const flame1Ref = useRef<THREE.Mesh>(null)
  const flame2Ref = useRef<THREE.Mesh>(null)
  const lightRef = useRef<THREE.PointLight>(null)
  const [nearestLogId, setNearestLogId] = useState<string | null>(null)
  const nearestLogRef = useRef<LogSeat | null>(null)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (flame1Ref.current) {
      flame1Ref.current.scale.set(
        1 + Math.sin(t * 7.5) * 0.08,
        1 + Math.sin(t * 10.2) * 0.16,
        1 + Math.cos(t * 8.1) * 0.08,
      )
      flame1Ref.current.rotation.y = t * 0.8
    }
    if (flame2Ref.current) {
      flame2Ref.current.scale.set(
        1 + Math.cos(t * 9.3) * 0.1,
        1 + Math.sin(t * 12.1 + 1.2) * 0.2,
        1 + Math.sin(t * 8.7) * 0.1,
      )
      flame2Ref.current.rotation.y = -t * 1.1
    }
    if (lightRef.current) {
      lightRef.current.intensity = 2.2 + Math.sin(t * 8.5) * 0.35
    }
  })

  useEffect(() => {
    const checkNearest = () => {
      let closest: LogSeat | null = null
      let bestDist = SEAT_INTERACT_RANGE
      for (const log of CAMPFIRE_LOGS) {
        if (isSlotOccupied(log.id)) continue
        const d = Math.hypot(localPlayerState.x - log.x, localPlayerState.z - log.z)
        if (d <= bestDist) {
          bestDist = d
          closest = log
        }
      }
      nearestLogRef.current = closest
      const nextId = closest?.id ?? null
      setNearestLogId((prev) => (prev === nextId ? prev : nextId))
    }
    checkNearest()
    const id = window.setInterval(checkNearest, 150)
    return () => window.clearInterval(id)
  }, [])

  const toggleSitOnLog = (log: LogSeat) => {
    if (localPlayerState.currentSeatId === log.id) {
      clearLocalOccupancy()
      setPendingSeatTarget(null)
      setLocalEmote('idle')
      return
    }
    if (!requireWithinInteractRange(log.x, log.z, SEAT_INTERACT_RANGE)) return
    if (isSlotOccupied(log.id)) {
      showOccupancyNotice('มีคนนั่งอยู่')
      return
    }
    clearLocalOccupancy()
    setLocalSeatId(log.id)
    setPendingSeatTarget({ x: log.x, y: 0.12, z: log.z, rotationY: log.rotY })
    setLocalEmote('sit')
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.defaultPrevented || e.code !== 'KeyE') return

      if (localPlayerState.currentSeatId?.startsWith('campfire_log_')) {
        e.preventDefault()
        clearLocalOccupancy()
        setPendingSeatTarget(null)
        setLocalEmote('idle')
        return
      }
      if (!nearestLogRef.current) return
      e.preventDefault()
      toggleSitOnLog(nearestLogRef.current)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <group>
      {/* Campfire */}
      <group position={CAMPFIRE_POS}>
        {isLit && (
          <pointLight
            ref={lightRef}
            position={[0, 1.15, 0]}
            color="#fb923c"
            intensity={2.2}
            distance={9.5}
            decay={2}
            castShadow={false}
          />
        )}

        {Array.from({ length: 8 }).map((_, i) => {
          const ang = (i / 8) * Math.PI * 2
          return (
            <mesh
              key={i}
              position={[Math.cos(ang) * 0.78, 0.14, Math.sin(ang) * 0.78]}
              castShadow
              receiveShadow
            >
              <dodecahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#94a3b8' : '#64748b'} roughness={0.92} flatShading />
            </mesh>
          )
        })}

        {[0, 1.05, 2.1].map((rot, i) => (
          <mesh key={i} position={[0, 0.18, 0]} rotation={[0, rot, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.1, 0.12, 1.15, 6]} />
            <meshStandardMaterial color="#5c3a21" roughness={0.92} flatShading />
          </mesh>
        ))}

        <mesh ref={flame1Ref} position={[0, 0.62, 0]}>
          <coneGeometry args={[0.38, 0.95, 5]} />
          <meshStandardMaterial
            color="#f97316"
            emissive="#ea580c"
            emissiveIntensity={1.4}
            roughness={0.4}
            flatShading
          />
        </mesh>
        <mesh ref={flame2Ref} position={[0, 0.48, 0]}>
          <coneGeometry args={[0.24, 0.68, 5]} />
          <meshStandardMaterial
            color="#fde047"
            emissive="#facc15"
            emissiveIntensity={1.6}
            roughness={0.35}
            flatShading
          />
        </mesh>
      </group>

      {/* 4 Sittable Campfire Logs */}
      {CAMPFIRE_LOGS.map((log) => {
        const isNear = nearestLogId === log.id
        return (
          <group
            key={log.id}
            position={[log.x, 0, log.z]}
            rotation={[0, log.rotY, 0]}
            onClick={(e) => {
              e.stopPropagation()
              toggleSitOnLog(log)
            }}
          >
            <mesh position={[0, 0.24, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
              <cylinderGeometry args={[0.24, 0.26, 1.45, 7]} />
              <meshStandardMaterial color="#8d5b34" roughness={0.92} flatShading />
            </mesh>
            <mesh position={[-0.73, 0.24, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.21, 0.21, 0.04, 7]} />
              <meshStandardMaterial color="#e5c79e" roughness={0.9} flatShading />
            </mesh>
            <mesh position={[0.73, 0.24, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.21, 0.21, 0.04, 7]} />
              <meshStandardMaterial color="#e5c79e" roughness={0.9} flatShading />
            </mesh>

            {!isPhotoMode && isNear && !isOccupied && (
              <Html
                position={[0, 1.05, 0]}
                center
                distanceFactor={10}
                style={{ pointerEvents: 'auto', userSelect: 'none', WebkitUserSelect: 'none' }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  className="scene-html-pill"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleSitOnLog(log)
                  }}
                >
                  [E] นั่งขอนไม้
                </div>
              </Html>
            )}
          </group>
        )
      })}
    </group>
  )
}

function SnowmanAndProps() {
  return (
    <group>
      {/* Cute mini snowman */}
      <group position={[-5.4, 0, 43.2]} rotation={[0, 0.65, 0]}>
        <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
          <dodecahedronGeometry args={[0.48, 1]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.92} flatShading />
        </mesh>
        <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
          <dodecahedronGeometry args={[0.34, 1]} />
          <meshStandardMaterial color="#ffffff" roughness={0.92} flatShading />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <torusGeometry args={[0.28, 0.06, 6, 12]} />
          <meshStandardMaterial color="#ef4444" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.95, 0.36]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.06, 0.24, 5]} />
          <meshStandardMaterial color="#f97316" roughness={0.8} />
        </mesh>
        <mesh position={[-0.12, 1.04, 0.28]}>
          <sphereGeometry args={[0.04, 6, 6]} />
          <meshStandardMaterial color="#1f2937" />
        </mesh>
        <mesh position={[0.12, 1.04, 0.28]}>
          <sphereGeometry args={[0.04, 6, 6]} />
          <meshStandardMaterial color="#1f2937" />
        </mesh>
      </group>

      {/* Candy canes flanking cabin entry */}
      {[-1.55, 1.55].map((cx) => (
        <group key={cx} position={[cx, 0, 44.3]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.075, 1.1, 6]} />
            <meshStandardMaterial color="#ef4444" roughness={0.6} flatShading />
          </mesh>
          <mesh position={[0.12, 1.1, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <torusGeometry args={[0.12, 0.075, 6, 8, Math.PI]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.6} flatShading />
          </mesh>
        </group>
      ))}

      {/* Subtle snow-dusted rustic fence segments framing zone sides */}
      {[-8.2, 8.6].map((fx) => (
        <group key={fx} position={[fx, 0, 38.4]}>
          <mesh position={[-1.0, 0.45, 0]} castShadow>
            <boxGeometry args={[0.16, 0.9, 0.16]} />
            <meshStandardMaterial color="#7c5030" roughness={0.92} flatShading />
          </mesh>
          <mesh position={[1.0, 0.45, 0]} castShadow>
            <boxGeometry args={[0.16, 0.9, 0.16]} />
            <meshStandardMaterial color="#7c5030" roughness={0.92} flatShading />
          </mesh>
          <mesh position={[0, 0.62, 0]} castShadow>
            <boxGeometry args={[2.16, 0.12, 0.1]} />
            <meshStandardMaterial color="#8d6242" roughness={0.92} flatShading />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <boxGeometry args={[2.1, 0.07, 0.12]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.94} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export default function ChristmasCabinZone() {
  return (
    <group>
      {/* Flat snow patches blending into the meadow (no heavy particles) */}
      <mesh rotation={[-Math.PI / 2, 0, 0.18]} position={[0, 0.008, 46.2]} scale={[16.5, 11.8, 1]} receiveShadow>
        <circleGeometry args={[1, 12]} />
        <meshStandardMaterial color="#eef6fb" roughness={0.96} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, -0.15]} position={[0, 0.01, 41.2]} scale={[6.2, 4.8, 1]} receiveShadow>
        <circleGeometry args={[1, 10]} />
        <meshStandardMaterial color="#e2eef6" roughness={0.96} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.3, 0.009, 36.2]} receiveShadow>
        <planeGeometry args={[3.6, 7.6]} />
        <meshStandardMaterial color="#eaf3f9" roughness={0.96} />
      </mesh>

      <CozyCabin />
      <CampfireAndLogs />
      <GrandChristmasTree />
      <SnowmanAndProps />

      {PINE_TREES.map((p, i) => (
        <PineTree key={i} {...p} />
      ))}
    </group>
  )
}
