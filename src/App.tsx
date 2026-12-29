import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import VoiceChat from './components/VoiceChat'
import RemotePlayers from './components/RemotePlayers'
import { updateLocalPlayerState } from './hooks/usePlayerSync'
import './App.css'

// Deterministic pseudo-random generator for stable layout
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

// World layout constants
const POND_HALF_W = 8.2
const POND_HALF_D = 11.2
const ROAD_CENTER_X = 14
const ROAD_WIDTH = 5.4
const WORLD_LIMIT_X = 36
const WORLD_LIMIT_Z = 36

const PINK_PALETTE = ['#f7a9c4', '#f9c3d5', '#ef8fb1', '#fde1eb', '#f5b3cb']
const GRASS_PATCH_COLORS = ['#93cc7b', '#a8d98e', '#88c171', '#b4e09b']

interface TreeData {
  position: [number, number, number]
  scale: number
  rotation: number
  colorOffset: number
}

interface PetalData {
  x: number
  y: number
  z: number
  speedY: number
  swayAmp: number
  swaySpeed: number
  rotSpeedX: number
  rotSpeedZ: number
  phase: number
  scale: number
  color: string
}

interface CloudData {
  position: [number, number, number]
  scale: number
  speed: number
}

function Lighting() {
  return (
    <>
      <color attach="background" args={['#b8e3f8']} />
      <fog attach="fog" args={['#dceef7', 42, 118]} />

      {/* Soft Ghibli sky/grass ambient fill */}
      <hemisphereLight args={['#d4f0ff', '#a2cc82', 1.15]} />
      <ambientLight intensity={0.28} color="#fff6e6" />

      {/* Warm golden afternoon sunlight */}
      <directionalLight
        position={[26, 36, 22]}
        intensity={2.15}
        color="#ffefc9"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-42}
        shadow-camera-right={42}
        shadow-camera-top={42}
        shadow-camera-bottom={-42}
        shadow-camera-near={5}
        shadow-camera-far={110}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />

      {/* Cool-pastel opposite fill light so shadows stay soft */}
      <directionalLight position={[-22, 16, -18]} intensity={0.45} color="#cce8ff" />
    </>
  )
}

function SkyClouds() {
  const groupRef = useRef<THREE.Group>(null)

  const clouds = useMemo<CloudData[]>(
    () => [
      { position: [-28, 22, -38], scale: 1.35, speed: 0.45 },
      { position: [12, 26, -46], scale: 1.65, speed: 0.35 },
      { position: [38, 20, -28], scale: 1.1, speed: 0.5 },
      { position: [-40, 24, 6], scale: 1.25, speed: 0.4 },
      { position: [32, 23, 28], scale: 1.2, speed: 0.32 },
      { position: [-6, 27, 36], scale: 1.4, speed: 0.38 },
    ],
    [],
  )

  useFrame((_, delta) => {
    const group = groupRef.current
    if (!group) return
    const dt = Math.min(delta, 0.05)
    group.children.forEach((child, idx) => {
      const data = clouds[idx]
      child.position.x += data.speed * dt
      if (child.position.x > 65) {
        child.position.x = -65
      }
    })
  })

  return (
    <group ref={groupRef}>
      {clouds.map((cloud, idx) => (
        <group key={idx} position={cloud.position} scale={cloud.scale}>
          <mesh position={[0, 0, 0]}>
            <icosahedronGeometry args={[3.2, 1]} />
            <meshStandardMaterial color="#fffcf7" roughness={0.95} flatShading />
          </mesh>
          <mesh position={[2.8, -0.4, 0.3]} scale={0.75}>
            <icosahedronGeometry args={[3.0, 1]} />
            <meshStandardMaterial color="#f8f6f2" roughness={0.95} flatShading />
          </mesh>
          <mesh position={[-2.6, -0.5, -0.2]} scale={0.7}>
            <icosahedronGeometry args={[2.8, 1]} />
            <meshStandardMaterial color="#f9f7f3" roughness={0.95} flatShading />
          </mesh>
          <mesh position={[1.1, 1.3, -0.4]} scale={0.58}>
            <icosahedronGeometry args={[2.8, 1]} />
            <meshStandardMaterial color="#ffffff" roughness={0.95} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function GroundAndHills() {
  const patches = useMemo(() => {
    const rand = seededRandom(101)
    const items: Array<{
      x: number
      z: number
      rx: number
      rz: number
      color: string
      rot: number
    }> = []
    for (let i = 0; i < 48; i++) {
      const x = (rand() - 0.5) * 80
      const z = (rand() - 0.5) * 80
      // Skip directly over the pond and main roads
      if (Math.abs(x) < POND_HALF_W + 2 && Math.abs(z) < POND_HALF_D + 2) continue
      if (Math.abs(Math.abs(x) - ROAD_CENTER_X) < ROAD_WIDTH * 0.72) continue
      items.push({
        x,
        z,
        rx: 2 + rand() * 3.5,
        rz: 2 + rand() * 3.5,
        color: GRASS_PATCH_COLORS[Math.floor(rand() * GRASS_PATCH_COLORS.length)],
        rot: rand() * Math.PI,
      })
    }
    return items
  }, [])

  const hills = useMemo<Array<{ pos: [number, number, number]; scale: [number, number, number]; color: string }>>(
    () => [
      { pos: [-56, -2.5, -52], scale: [26, 12, 20], color: '#97cb86' },
      { pos: [-16, -3, -64], scale: [30, 14, 22], color: '#a5d490' },
      { pos: [34, -2.8, -58], scale: [28, 13, 21], color: '#8ec47e' },
      { pos: [62, -2.2, -16], scale: [24, 10, 26], color: '#9fd08a' },
      { pos: [-62, -2.2, 8], scale: [24, 11, 28], color: '#99cb86' },
      { pos: [58, -3, 46], scale: [26, 11, 22], color: '#a8d694' },
      { pos: [-48, -3, 52], scale: [28, 12, 22], color: '#93c882' },
    ],
    [],
  )

  return (
    <group>
      {/* Main light-green pastel meadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[180, 180]} />
        <meshStandardMaterial color="#a1d488" roughness={0.95} />
      </mesh>

      {/* Soft grass color patches */}
      {patches.map((p, idx) => (
        <mesh
          key={idx}
          position={[p.x, -0.005, p.z]}
          rotation={[-Math.PI / 2, 0, p.rot]}
          scale={[p.rx, p.rz, 1]}
          receiveShadow
        >
          <circleGeometry args={[1, 7]} />
          <meshStandardMaterial color={p.color} roughness={0.96} />
        </mesh>
      ))}

      {/* Gentle distant low-poly hills */}
      {hills.map((h, idx) => (
        <mesh key={idx} position={h.pos} scale={h.scale} receiveShadow>
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color={h.color} roughness={0.95} flatShading />
        </mesh>
      ))}
    </group>
  )
}

function PhraPhirunPond() {
  const waterRef = useRef<THREE.Mesh>(null)
  const rippleRef = useRef<THREE.Mesh>(null)

  const lilyPads = useMemo(
    () => [
      { pos: [-4.6, -0.1, -6.2] as [number, number, number], s: 0.9, rot: 0.4, flower: true },
      { pos: [-3.4, -0.1, -5.0] as [number, number, number], s: 0.65, rot: 1.9, flower: false },
      { pos: [4.8, -0.1, -6.8] as [number, number, number], s: 0.85, rot: 2.5, flower: true },
      { pos: [5.6, -0.1, 4.9] as [number, number, number], s: 0.95, rot: 0.9, flower: true },
      { pos: [4.2, -0.1, 6.2] as [number, number, number], s: 0.62, rot: 3.1, flower: false },
      { pos: [-5.1, -0.1, 6.4] as [number, number, number], s: 0.82, rot: 1.2, flower: false },
      { pos: [-3.9, -0.1, 7.2] as [number, number, number], s: 0.72, rot: 2.2, flower: true },
      { pos: [-5.3, -0.1, 0.8] as [number, number, number], s: 0.7, rot: 0.1, flower: false },
    ],
    [],
  )

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (waterRef.current) {
      waterRef.current.position.y = -0.14 + Math.sin(t * 1.4) * 0.025
    }
    if (rippleRef.current) {
      const pulse = 1 + ((t * 0.45) % 1) * 1.35
      rippleRef.current.scale.set(pulse, pulse, 1)
      const mat = rippleRef.current.material as THREE.MeshBasicMaterial
      mat.opacity = Math.max(0, 0.42 * (1 - ((t * 0.45) % 1)))
    }
  })

  const innerW = POND_HALF_W * 2 - 0.6
  const innerD = POND_HALF_D * 2 - 0.6
  const curbW = 0.85
  const curbH = 0.34

  return (
    <group position={[0, 0, 0]}>
      {/* Warm sandy-teal pond floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.45, 0]} receiveShadow>
        <planeGeometry args={[innerW + 0.5, innerD + 0.5]} />
        <meshStandardMaterial color="#67a9b3" roughness={0.95} />
      </mesh>

      {/* Translucent pastel water surface */}
      <mesh ref={waterRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.14, 0]} receiveShadow>
        <planeGeometry args={[innerW + 0.4, innerD + 0.4]} />
        <meshStandardMaterial
          color="#7bd5e8"
          roughness={0.22}
          metalness={0.08}
          transparent
          opacity={0.82}
        />
      </mesh>

      {/* Cream stone curbs framing the rectangular pond */}
      <mesh position={[0, curbH / 2 - 0.08, -POND_HALF_D]} castShadow receiveShadow>
        <boxGeometry args={[POND_HALF_W * 2 + curbW, curbH, curbW]} />
        <meshStandardMaterial color="#efe6d4" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0, curbH / 2 - 0.08, POND_HALF_D]} castShadow receiveShadow>
        <boxGeometry args={[POND_HALF_W * 2 + curbW, curbH, curbW]} />
        <meshStandardMaterial color="#efe6d4" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[-POND_HALF_W, curbH / 2 - 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[curbW, curbH, POND_HALF_D * 2 - curbW]} />
        <meshStandardMaterial color="#efe6d4" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[POND_HALF_W, curbH / 2 - 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[curbW, curbH, POND_HALF_D * 2 - curbW]} />
        <meshStandardMaterial color="#efe6d4" roughness={0.88} flatShading />
      </mesh>

      {/* Subtle corner stone bollards */}
      {[
        [-POND_HALF_W, -POND_HALF_D],
        [POND_HALF_W, -POND_HALF_D],
        [-POND_HALF_W, POND_HALF_D],
        [POND_HALF_W, POND_HALF_D],
      ].map(([x, z], idx) => (
        <group key={idx} position={[x, 0, z]}>
          <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.92, 0.72, 0.92]} />
            <meshStandardMaterial color="#e8dec9" roughness={0.85} flatShading />
          </mesh>
          <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.08, 0.14, 1.08]} />
            <meshStandardMaterial color="#f5efe2" roughness={0.8} flatShading />
          </mesh>
        </group>
      ))}

      {/* Cute central stepped pedestal inspired by สระพระพิรุณ */}
      <group position={[0, -0.05, 0]}>
        <mesh ref={rippleRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]}>
          <ringGeometry args={[1.65, 1.85, 24]} />
          <meshBasicMaterial color="#e9fbff" transparent opacity={0.35} />
        </mesh>

        <mesh position={[0, 0.15, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.9, 2.2, 0.45, 8]} />
          <meshStandardMaterial color="#e8dfd0" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.15, 1.4, 0.45, 8]} />
          <meshStandardMaterial color="#f1e9da" roughness={0.82} flatShading />
        </mesh>
        <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.42, 0.62, 1.0, 6]} />
          <meshStandardMaterial color="#dfd4c0" roughness={0.8} flatShading />
        </mesh>
        {/* Stylized green-gold emblem crystal / ornament on top */}
        <mesh position={[0, 2.1, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <octahedronGeometry args={[0.52, 0]} />
          <meshStandardMaterial color="#5ca87c" roughness={0.35} metalness={0.18} flatShading />
        </mesh>
        <mesh position={[0, 2.1, 0]} rotation={[Math.PI / 4, 0, Math.PI / 4]}>
          <torusGeometry args={[0.72, 0.05, 6, 12]} />
          <meshStandardMaterial color="#f0cf84" roughness={0.4} metalness={0.25} flatShading />
        </mesh>
      </group>

      {/* Floating lily pads & lotus blossoms */}
      {lilyPads.map((pad, idx) => (
        <group key={idx} position={pad.pos} rotation={[0, pad.rot, 0]} scale={pad.s}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[0.78, 8, 0.25, Math.PI * 1.85]} />
            <meshStandardMaterial color="#6db874" roughness={0.85} flatShading />
          </mesh>
          {pad.flower && (
            <group position={[0.1, 0.14, 0]}>
              <mesh castShadow>
                <dodecahedronGeometry args={[0.24, 0]} />
                <meshStandardMaterial color="#f9c3d8" roughness={0.75} flatShading />
              </mesh>
              <mesh position={[0, 0.12, 0]}>
                <octahedronGeometry args={[0.1, 0]} />
                <meshStandardMaterial color="#ffe899" roughness={0.7} flatShading />
              </mesh>
            </group>
          )}
        </group>
      ))}
    </group>
  )
}

function ConcreteRoads() {
  const dashPositions = [-26, -21, -16, -11, -6, -1, 4, 9, 14, 19, 24]
  const crossDashX = [-8, -3, 2, 7]

  return (
    <group>
      {/* Left avenue flanking the pond */}
      <group position={[-ROAD_CENTER_X, 0, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
          <planeGeometry args={[ROAD_WIDTH, 68]} />
          <meshStandardMaterial color="#ddd7cc" roughness={0.94} />
        </mesh>
        {/* Curbs */}
        <mesh position={[-ROAD_WIDTH / 2 - 0.18, 0.05, 0]} receiveShadow>
          <boxGeometry args={[0.36, 0.12, 68]} />
          <meshStandardMaterial color="#eee7da" roughness={0.9} />
        </mesh>
        <mesh position={[ROAD_WIDTH / 2 + 0.18, 0.05, 0]} receiveShadow>
          <boxGeometry args={[0.36, 0.12, 68]} />
          <meshStandardMaterial color="#eee7da" roughness={0.9} />
        </mesh>
        {/* Soft dashed lane lines */}
        {dashPositions.map((z, idx) => (
          <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, z]}>
            <planeGeometry args={[0.18, 2.2]} />
            <meshStandardMaterial color="#faf6ed" roughness={0.9} />
          </mesh>
        ))}
      </group>

      {/* Right avenue flanking the pond */}
      <group position={[ROAD_CENTER_X, 0, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
          <planeGeometry args={[ROAD_WIDTH, 68]} />
          <meshStandardMaterial color="#ddd7cc" roughness={0.94} />
        </mesh>
        <mesh position={[-ROAD_WIDTH / 2 - 0.18, 0.05, 0]} receiveShadow>
          <boxGeometry args={[0.36, 0.12, 68]} />
          <meshStandardMaterial color="#eee7da" roughness={0.9} />
        </mesh>
        <mesh position={[ROAD_WIDTH / 2 + 0.18, 0.05, 0]} receiveShadow>
          <boxGeometry args={[0.36, 0.12, 68]} />
          <meshStandardMaterial color="#eee7da" roughness={0.9} />
        </mesh>
        {dashPositions.map((z, idx) => (
          <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, z]}>
            <planeGeometry args={[0.18, 2.2]} />
            <meshStandardMaterial color="#faf6ed" roughness={0.9} />
          </mesh>
        ))}
      </group>

      {/* North & South connecting walkways around the pond */}
      {[-15.2, 15.2].map((zPos, i) => (
        <group key={i} position={[0, 0, zPos]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]} receiveShadow>
            <planeGeometry args={[ROAD_CENTER_X * 2 - ROAD_WIDTH + 0.6, 4.2]} />
            <meshStandardMaterial color="#e0dad0" roughness={0.94} />
          </mesh>
          <mesh position={[0, 0.045, -2.2]} receiveShadow>
            <boxGeometry args={[ROAD_CENTER_X * 2 - ROAD_WIDTH, 0.1, 0.28]} />
            <meshStandardMaterial color="#eee7da" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.045, 2.2]} receiveShadow>
            <boxGeometry args={[ROAD_CENTER_X * 2 - ROAD_WIDTH, 0.1, 0.28]} />
            <meshStandardMaterial color="#eee7da" roughness={0.9} />
          </mesh>
          {crossDashX.map((x, idx) => (
            <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.03, 0]}>
              <planeGeometry args={[2.0, 0.16]} />
              <meshStandardMaterial color="#faf6ed" roughness={0.9} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function PinkTrumpetTree({ position, scale, rotation, colorOffset }: TreeData) {
  const c1 = PINK_PALETTE[colorOffset % PINK_PALETTE.length]
  const c2 = PINK_PALETTE[(colorOffset + 1) % PINK_PALETTE.length]
  const c3 = PINK_PALETTE[(colorOffset + 2) % PINK_PALETTE.length]
  const c4 = PINK_PALETTE[(colorOffset + 3) % PINK_PALETTE.length]

  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      {/* Tapered low-poly trunk */}
      <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.36, 3.0, 6]} />
        <meshStandardMaterial color="#8f6c53" roughness={0.92} flatShading />
      </mesh>
      {/* Subtle side branch */}
      <mesh position={[0.42, 2.5, 0.12]} rotation={[0, 0, -0.58]} castShadow>
        <cylinderGeometry args={[0.1, 0.16, 1.25, 5]} />
        <meshStandardMaterial color="#8f6c53" roughness={0.92} flatShading />
      </mesh>
      <mesh position={[-0.38, 2.6, -0.18]} rotation={[0.2, 0, 0.52]} castShadow>
        <cylinderGeometry args={[0.09, 0.15, 1.15, 5]} />
        <meshStandardMaterial color="#8f6c53" roughness={0.92} flatShading />
      </mesh>

      {/* Lush pastel pink blossom canopy */}
      <mesh position={[0, 3.9, 0]} castShadow receiveShadow>
        <icosahedronGeometry args={[1.95, 1]} />
        <meshStandardMaterial color={c1} roughness={0.86} flatShading />
      </mesh>
      <mesh position={[1.25, 3.45, 0.35]} castShadow receiveShadow>
        <dodecahedronGeometry args={[1.35, 0]} />
        <meshStandardMaterial color={c2} roughness={0.86} flatShading />
      </mesh>
      <mesh position={[-1.18, 3.55, -0.3]} castShadow receiveShadow>
        <dodecahedronGeometry args={[1.3, 0]} />
        <meshStandardMaterial color={c3} roughness={0.86} flatShading />
      </mesh>
      <mesh position={[0.2, 4.7, -0.35]} castShadow receiveShadow>
        <icosahedronGeometry args={[1.18, 0]} />
        <meshStandardMaterial color={c4} roughness={0.86} flatShading />
      </mesh>
      <mesh position={[-0.25, 3.4, 1.1]} castShadow receiveShadow>
        <dodecahedronGeometry args={[1.05, 0]} />
        <meshStandardMaterial color={c2} roughness={0.86} flatShading />
      </mesh>
    </group>
  )
}

function PinkTrumpetAvenue() {
  const trees = useMemo<TreeData[]>(() => {
    const rand = seededRandom(2026)
    const list: TreeData[] = []
    const zRows = [-24, -17, -10, -3, 4, 11, 18, 25]

    // Left road avenue (both sides of road at x = -14)
    zRows.forEach((z, idx) => {
      list.push({
        position: [-ROAD_CENTER_X - 4.1, 0, z],
        scale: 0.92 + rand() * 0.25,
        rotation: rand() * Math.PI * 2,
        colorOffset: idx,
      })
      // Inner row between pond and road (avoid blocking the north/south walkways)
      if (Math.abs(z - 15.2) > 3.2 && Math.abs(z + 15.2) > 3.2) {
        list.push({
          position: [-ROAD_CENTER_X + 4.0, 0, z],
          scale: 0.86 + rand() * 0.2,
          rotation: rand() * Math.PI * 2,
          colorOffset: idx + 2,
        })
      }
    })

    // Right road avenue (both sides of road at x = +14)
    zRows.forEach((z, idx) => {
      list.push({
        position: [ROAD_CENTER_X + 4.1, 0, z],
        scale: 0.92 + rand() * 0.25,
        rotation: rand() * Math.PI * 2,
        colorOffset: idx + 1,
      })
      if (Math.abs(z - 15.2) > 3.2 && Math.abs(z + 15.2) > 3.2) {
        list.push({
          position: [ROAD_CENTER_X - 4.0, 0, z],
          scale: 0.86 + rand() * 0.2,
          rotation: rand() * Math.PI * 2,
          colorOffset: idx + 3,
        })
      }
    })

    return list
  }, [])

  // Scattered fallen pink petals along the roads
  const groundPetals = useMemo(() => {
    const rand = seededRandom(77)
    const items: Array<{ pos: [number, number, number]; rot: number; scale: number; color: string }> = []
    for (let i = 0; i < 110; i++) {
      const side = rand() > 0.5 ? 1 : -1
      const x = side * ROAD_CENTER_X + (rand() - 0.5) * 9.5
      const z = (rand() - 0.5) * 56
      items.push({
        pos: [x, 0.036, z],
        rot: rand() * Math.PI * 2,
        scale: 0.14 + rand() * 0.16,
        color: PINK_PALETTE[Math.floor(rand() * PINK_PALETTE.length)],
      })
    }
    return items
  }, [])

  return (
    <group>
      {trees.map((tree, idx) => (
        <PinkTrumpetTree key={idx} {...tree} />
      ))}

      {groundPetals.map((p, idx) => (
        <mesh key={idx} position={p.pos} rotation={[-Math.PI / 2, 0, p.rot]} scale={p.scale}>
          <circleGeometry args={[1, 5]} />
          <meshStandardMaterial color={p.color} roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}

function FallingPetals() {
  const count = 90
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const petals = useMemo<PetalData[]>(() => {
    const rand = seededRandom(555)
    const list: PetalData[] = []
    for (let i = 0; i < count; i++) {
      const side = rand() > 0.5 ? 1 : -1
      list.push({
        x: side * ROAD_CENTER_X + (rand() - 0.5) * 11,
        y: rand() * 8.5 + 0.5,
        z: (rand() - 0.5) * 56,
        speedY: 0.55 + rand() * 0.65,
        swayAmp: 0.45 + rand() * 0.7,
        swaySpeed: 0.9 + rand() * 1.1,
        rotSpeedX: (rand() - 0.5) * 2.5,
        rotSpeedZ: (rand() - 0.5) * 2.5,
        phase: rand() * Math.PI * 2,
        scale: 0.11 + rand() * 0.1,
        color: PINK_PALETTE[Math.floor(rand() * PINK_PALETTE.length)],
      })
    }
    return list
  }, [])

  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    const color = new THREE.Color()
    petals.forEach((p, idx) => {
      color.set(p.color)
      mesh.setColorAt(idx, color)
    })
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [petals])

  useFrame((state) => {
    const mesh = meshRef.current
    if (!mesh) return
    const t = state.clock.elapsedTime

    petals.forEach((p, idx) => {
      const yRange = 8.2
      const currentY = yRange - ((t * p.speedY + (yRange - p.y)) % yRange) + 0.06
      const swayX = Math.sin(t * p.swaySpeed + p.phase) * p.swayAmp
      const swayZ = Math.cos(t * p.swaySpeed * 0.8 + p.phase) * p.swayAmp * 0.6
      dummy.position.set(p.x + swayX, currentY, p.z + swayZ)
      dummy.rotation.set(t * p.rotSpeedX + p.phase, p.phase, t * p.rotSpeedZ)
      dummy.scale.set(p.scale, p.scale * 0.35, p.scale * 1.4)
      dummy.updateMatrix()
      mesh.setMatrixAt(idx, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#ffffff" roughness={0.75} />
    </instancedMesh>
  )
}

function CampusProps() {
  const benches: Array<{ pos: [number, number, number]; rot: number }> = [
    { pos: [-9.8, 0, -5], rot: Math.PI / 2 },
    { pos: [-9.8, 0, 5], rot: Math.PI / 2 },
    { pos: [9.8, 0, -5], rot: -Math.PI / 2 },
    { pos: [9.8, 0, 5], rot: -Math.PI / 2 },
  ]

  const lamps: Array<[number, number, number]> = [
    [-10.6, 0, -12],
    [-10.6, 0, 12],
    [10.6, 0, -12],
    [10.6, 0, 12],
  ]

  const bushes: Array<{ pos: [number, number, number]; s: number }> = [
    { pos: [-9.9, 0.25, -8.5], s: 0.72 },
    { pos: [-10.0, 0.22, 8.8], s: 0.66 },
    { pos: [9.9, 0.25, -8.8], s: 0.7 },
    { pos: [10.0, 0.22, 8.4], s: 0.68 },
    { pos: [-22, 0.3, -12], s: 0.9 },
    { pos: [22, 0.3, 10], s: 0.95 },
  ]

  return (
    <group>
      {/* Cute wooden park benches beside the pond */}
      {benches.map((b, idx) => (
        <group key={idx} position={b.pos} rotation={[0, b.rot, 0]}>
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
        </group>
      ))}

      {/* Pastel street lamps */}
      {lamps.map((pos, idx) => (
        <group key={idx} position={pos}>
          <mesh position={[0, 1.8, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.13, 3.6, 6]} />
            <meshStandardMaterial color="#587061" roughness={0.75} flatShading />
          </mesh>
          <mesh position={[0, 3.65, 0]}>
            <octahedronGeometry args={[0.28, 0]} />
            <meshStandardMaterial
              color="#fff4cc"
              emissive="#ffe29a"
              emissiveIntensity={0.45}
              roughness={0.3}
              flatShading
            />
          </mesh>
        </group>
      ))}

      {/* Low-poly bushes */}
      {bushes.map((bush, idx) => (
        <group key={idx} position={bush.pos} scale={bush.s}>
          <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
            <dodecahedronGeometry args={[0.85, 0]} />
            <meshStandardMaterial color="#76b868" roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0.58, 0.15, 0.2]} castShadow receiveShadow>
            <dodecahedronGeometry args={[0.58, 0]} />
            <meshStandardMaterial color="#84c474" roughness={0.9} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function PlayerCharacter() {
  const { camera } = useThree()
  const playerRef = useRef<THREE.Group>(null)
  const bodyBounceRef = useRef<THREE.Group>(null)
  const leftLegRef = useRef<THREE.Mesh>(null)
  const rightLegRef = useRef<THREE.Mesh>(null)
  const leftArmRef = useRef<THREE.Mesh>(null)
  const rightArmRef = useRef<THREE.Mesh>(null)

  const keysRef = useRef<Record<string, boolean>>({})
  const targetRotationY = useRef<number>(Math.PI)
  const walkPhaseRef = useRef<number>(0)
  const moveVec = useMemo(() => new THREE.Vector3(), [])
  const desiredCamPos = useMemo(() => new THREE.Vector3(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(), [])

  // Start facing down the pink trumpet avenue with the pond on the left
  const startPos = useMemo(() => new THREE.Vector3(ROAD_CENTER_X, 0, 18), [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight'
      ) {
        e.preventDefault()
      }
      keysRef.current[code] = true
    }

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false
    }

    const onBlur = () => {
      keysRef.current = {}
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  // Set initial camera placement cleanly behind the player
  useEffect(() => {
    camera.position.set(startPos.x + 2.2, 6.2, startPos.z + 10.2)
    camera.lookAt(startPos.x - 1.5, 1.4, startPos.z - 6)
  }, [camera, startPos])

  useFrame((_, delta) => {
    const player = playerRef.current
    if (!player) return
    const dt = Math.min(delta, 0.05)

    const keys = keysRef.current
    const moveZ = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0)
    const moveX = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0)
    const isMoving = moveX !== 0 || moveZ !== 0
    const isRunning = Boolean(keys.ShiftLeft || keys.ShiftRight)
    const speed = isRunning ? 10.5 : 6.4

    if (isMoving) {
      moveVec.set(moveX, 0, moveZ).normalize()
      const nextX = THREE.MathUtils.clamp(player.position.x + moveVec.x * speed * dt, -WORLD_LIMIT_X, WORLD_LIMIT_X)
      const nextZ = THREE.MathUtils.clamp(player.position.z + moveVec.z * speed * dt, -WORLD_LIMIT_Z, WORLD_LIMIT_Z)

      // Smoothly block walking into the rectangular pond water
      const pondPad = 0.9
      const inPondX = Math.abs(nextX) < POND_HALF_W + pondPad
      const inPondZ = Math.abs(nextZ) < POND_HALF_D + pondPad

      if (!(inPondX && inPondZ)) {
        player.position.x = nextX
        player.position.z = nextZ
      } else {
        // Slide along the pond curb axis
        const curInX = Math.abs(player.position.x) < POND_HALF_W + pondPad
        const curInZ = Math.abs(player.position.z) < POND_HALF_D + pondPad
        if (!curInX) {
          player.position.z = nextZ
        } else if (!curInZ) {
          player.position.x = nextX
        }
      }

      targetRotationY.current = Math.atan2(moveVec.x, moveVec.z)
      walkPhaseRef.current += dt * (isRunning ? 14 : 9.5)
    } else {
      walkPhaseRef.current = 0
    }

    // Smooth shortest-angle character rotation
    let angleDiff = targetRotationY.current - player.rotation.y
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
    player.rotation.y += angleDiff * Math.min(1, dt * 12)

    // Simple cute boxy walk cycle animation
    const swing = isMoving ? Math.sin(walkPhaseRef.current) * 0.65 : 0
    const bob = isMoving ? Math.abs(Math.sin(walkPhaseRef.current)) * 0.1 : 0

    if (bodyBounceRef.current) {
      bodyBounceRef.current.position.y = THREE.MathUtils.lerp(bodyBounceRef.current.position.y, bob, dt * 14)
    }
    if (leftLegRef.current && rightLegRef.current && leftArmRef.current && rightArmRef.current) {
      leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, swing, dt * 14)
      rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -swing, dt * 14)
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -swing * 0.85, dt * 14)
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, swing * 0.85, dt * 14)
    }

    // Smooth third-person follow camera trailing behind the player
    desiredCamPos.set(player.position.x + 1.6, player.position.y + 6.4, player.position.z + 10.6)
    camera.position.lerp(desiredCamPos, Math.min(1, dt * 5.2))

    lookTarget.set(player.position.x, player.position.y + 1.35, player.position.z - 1.2)
    camera.lookAt(lookTarget)

    updateLocalPlayerState(
      player.position.x,
      player.position.y,
      player.position.z,
      player.rotation.y,
      isMoving,
    )
  })

  return (
    <group ref={playerRef} position={[startPos.x, startPos.y, startPos.z]} rotation={[0, Math.PI, 0]}>
      <group ref={bodyBounceRef}>
        {/* Legs */}
        <mesh ref={leftLegRef} position={[-0.2, 0.32, 0]} castShadow>
          <boxGeometry args={[0.26, 0.64, 0.28]} />
          <meshStandardMaterial color="#4e5e6e" roughness={0.85} flatShading />
        </mesh>
        <mesh ref={rightLegRef} position={[0.2, 0.32, 0]} castShadow>
          <boxGeometry args={[0.26, 0.64, 0.28]} />
          <meshStandardMaterial color="#4e5e6e" roughness={0.85} flatShading />
        </mesh>

        {/* Torso (cute cream shirt with KU pastel-green tie accent) */}
        <mesh position={[0, 0.96, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.74, 0.72, 0.44]} />
          <meshStandardMaterial color="#fdfaf4" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, 0.96, 0.23]}>
          <boxGeometry args={[0.12, 0.42, 0.04]} />
          <meshStandardMaterial color="#4c8c64" roughness={0.8} flatShading />
        </mesh>

        {/* Cute pastel backpack on the back (visible from follow camera!) */}
        <mesh position={[0, 0.98, -0.31]} castShadow>
          <boxGeometry args={[0.52, 0.52, 0.22]} />
          <meshStandardMaterial color="#f09bb6" roughness={0.85} flatShading />
        </mesh>

        {/* Arms */}
        <mesh ref={leftArmRef} position={[-0.5, 0.96, 0]} castShadow>
          <boxGeometry args={[0.22, 0.62, 0.24]} />
          <meshStandardMaterial color="#fdfaf4" roughness={0.85} flatShading />
        </mesh>
        <mesh ref={rightArmRef} position={[0.5, 0.96, 0]} castShadow>
          <boxGeometry args={[0.22, 0.62, 0.24]} />
          <meshStandardMaterial color="#fdfaf4" roughness={0.85} flatShading />
        </mesh>

        {/* Boxy head */}
        <mesh position={[0, 1.66, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.64, 0.62, 0.62]} />
          <meshStandardMaterial color="#ffdfc4" roughness={0.82} flatShading />
        </mesh>

        {/* Cozy dark-brown hair cap */}
        <mesh position={[0, 1.92, -0.02]} castShadow>
          <boxGeometry args={[0.68, 0.24, 0.66]} />
          <meshStandardMaterial color="#47362e" roughness={0.9} flatShading />
        </mesh>
        <mesh position={[0, 1.72, -0.28]}>
          <boxGeometry args={[0.66, 0.34, 0.14]} />
          <meshStandardMaterial color="#47362e" roughness={0.9} flatShading />
        </mesh>

        {/* Tiny eyes on the front face */}
        <mesh position={[-0.14, 1.64, 0.32]}>
          <boxGeometry args={[0.07, 0.09, 0.03]} />
          <meshStandardMaterial color="#2f2622" roughness={0.6} />
        </mesh>
        <mesh position={[0.14, 1.64, 0.32]}>
          <boxGeometry args={[0.07, 0.09, 0.03]} />
          <meshStandardMaterial color="#2f2622" roughness={0.6} />
        </mesh>
      </group>
    </group>
  )
}

function SceneContent() {
  return (
    <>
      <Lighting />
      <SkyClouds />
      <GroundAndHills />
      <PhraPhirunPond />
      <ConcreteRoads />
      <PinkTrumpetAvenue />
      <FallingPetals />
      <CampusProps />
      <PlayerCharacter />
      <RemotePlayers />
    </>
  )
}

export default function App() {
  return (
    <div className="app-shell">
      <div className="hud-badge">
        <h1 className="hud-title">KUKPS World — มก.กพส.</h1>
        <p className="hud-subtitle">สระพระพิรุณ &amp; ถนนชมพูพันธุ์ทิพย์</p>
      </div>

      <div className="hud-controls">
        <span className="key-group">
          <span className="key-cap">W</span>
          <span className="key-cap">A</span>
          <span className="key-cap">S</span>
          <span className="key-cap">D</span>
          <span>เดิน</span>
        </span>
        <span className="hud-divider" />
        <span className="key-group">
          <span className="key-cap">Shift</span>
          <span>วิ่ง</span>
        </span>
      </div>

      <Canvas shadows camera={{ fov: 46, near: 0.1, far: 180 }}>
        <SceneContent />
      </Canvas>

      <VoiceChat />
    </div>
  )
}
