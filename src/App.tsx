import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import VoiceChat from './components/VoiceChat'
import RemotePlayers from './components/RemotePlayers'
import InteractableChairs from './components/InteractableChairs'
import BottomHud from './components/BottomHud'
import MobileControls from './components/MobileControls'
import AvatarMesh from './components/AvatarMesh'
import PlayerNameSprite from './components/PlayerNameSprite'
import WardrobeModal from './components/WardrobeModal'
import ParkAttractions from './components/ParkAttractions'
import { BoardGameModal, BoardGamesScene } from './components/BoardGames'
import { ChatBoardModal, ChatBoardScene } from './components/ChatBoard'
import {
  FlightControlsHud,
  OwnerCommandButton,
  OwnerCommandModal,
} from './components/OwnerCommandHud'
import { NoticeBoardModal, NoticeBoardsScene } from './components/NoticeBoards'
import ParkElephants from './components/ParkElephants'
import {
  FishingRodStand,
  FishShopStall,
  PondFishingSystem,
  triggerFishingAction,
} from './components/FishingWorld'
import {
  CatchToast,
  FishShopModal,
  FishShowOffButton,
  FishingActionButton,
  InventoryButton,
  InventoryModal,
  MoneyBadge,
} from './components/EconomyHud'
import { economyState, isFishItemId, subscribeEconomy } from './hooks/useGameEconomy'
import ChristmasCabinZone, { isBlockedByChristmasZone } from './components/ChristmasCabinZone'
import ChristmasLeaderboards from './components/ChristmasLeaderboards'
import { HandHoldHud, PlayerProfileModal } from './components/PlayerSocialHud'
import {
  GiftInteractionHud,
  GiftShopModal,
  GiftShopScene,
  isBlockedByGiftShop,
} from './components/GiftShop'
import SkyAtmosphere from './components/SkyAtmosphere'
import Fireflies from './components/Fireflies'
import {
  BgmAudioController,
  PhotoModeButton,
  SettingsButtonAndPopover,
} from './components/SettingsModal'
import InAppBrowserBanner from './components/InAppBrowserBanner'
import PwaInstallModal from './components/PwaInstallModal'
import { useAppSettings } from './hooks/useAppSettings'
import {
  SELF_PROFILE_ID,
  SHOW_OFF_DURATION_MS,
  activeBobberTarget,
  canLocalFly,
  clearLocalOccupancy,
  getHandHoldFollowerPos,
  getLocalIdentity,
  heldLeaderPoseRef,
  isSecretItemId,
  localPlayerState,
  pendingSeatTarget,
  remotePlayerGroupsMap,
  remotePlayersMap,
  setLocalEmote,
  setPendingSeatTarget,
  setSelectedProfileId,
  smoothedPlayerTransforms,
  subscribeLocalUi,
  subscribeOccupancyNotice,
  updateLocalPlayerState,
  setVirtualMoveInput,
  virtualFlyInput,
  virtualMoveInput,
  wardrobeOpen,
  type AvatarConfig,
  type HoldingRole,
  type PlayerEmote,
} from './hooks/usePlayerSync'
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
const WORLD_LIMIT_Z_MIN = -36
const WORLD_LIMIT_Z_MAX = 54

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
  const patchesRef = useRef<THREE.InstancedMesh>(null)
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

  useEffect(() => {
    const mesh = patchesRef.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    patches.forEach((p, idx) => {
      dummy.position.set(p.x, -0.005, p.z)
      dummy.rotation.set(-Math.PI / 2, 0, p.rot)
      dummy.scale.set(p.rx, p.rz, 1)
      dummy.updateMatrix()
      mesh.setMatrixAt(idx, dummy.matrix)
      color.set(p.color)
      mesh.setColorAt(idx, color)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [patches])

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

      {/* Soft grass color patches (single InstancedMesh) */}
      <instancedMesh ref={patchesRef} args={[undefined, undefined, patches.length]} receiveShadow>
        <circleGeometry args={[1, 7]} />
        <meshStandardMaterial color="#ffffff" roughness={0.96} />
      </instancedMesh>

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
      { pos: [-4.6, 0.165, -6.2] as [number, number, number], s: 0.9, rot: 0.4, flower: true },
      { pos: [-3.4, 0.165, -5.0] as [number, number, number], s: 0.65, rot: 1.9, flower: false },
      { pos: [4.8, 0.165, -6.8] as [number, number, number], s: 0.85, rot: 2.5, flower: true },
      { pos: [5.6, 0.165, 4.9] as [number, number, number], s: 0.95, rot: 0.9, flower: true },
      { pos: [4.2, 0.165, 6.2] as [number, number, number], s: 0.62, rot: 3.1, flower: false },
      { pos: [-5.1, 0.165, 6.4] as [number, number, number], s: 0.82, rot: 1.2, flower: false },
      { pos: [-3.9, 0.165, 7.2] as [number, number, number], s: 0.72, rot: 2.2, flower: true },
      { pos: [-5.3, 0.165, 0.8] as [number, number, number], s: 0.7, rot: 0.1, flower: false },
    ],
    [],
  )

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (waterRef.current) {
      waterRef.current.position.y = 0.14 + Math.sin(t * 1.4) * 0.018
    }
    if (rippleRef.current) {
      const pulse = 1 + ((t * 0.45) % 1) * 1.35
      rippleRef.current.scale.set(pulse, pulse, 1)
      const mat = rippleRef.current.material as THREE.MeshBasicMaterial
      mat.opacity = Math.max(0, 0.48 * (1 - ((t * 0.45) % 1)))
    }
  })

  const innerW = POND_HALF_W * 2 - 0.6
  const innerD = POND_HALF_D * 2 - 0.6
  const curbW = 0.85
  const curbH = 0.46

  return (
    <group position={[0, 0, 0]}>
      {/* Warm sandy-teal pond floor (above meadow plane so water shows clearly) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[innerW + 0.5, innerD + 0.5]} />
        <meshStandardMaterial color="#3d8fa3" roughness={0.95} />
      </mesh>

      {/* Translucent pastel blue water surface (clickable to cast fishing rod) */}
      <mesh
        ref={waterRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.14, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation()
          triggerFishingAction()
        }}
      >
        <planeGeometry args={[innerW + 0.4, innerD + 0.4]} />
        <meshStandardMaterial
          color="#5ecbf0"
          roughness={0.18}
          metalness={0.1}
          transparent
          opacity={0.78}
        />
      </mesh>

      {/* Cream stone curbs framing the rectangular pond */}
      <mesh position={[0, curbH / 2 - 0.04, -POND_HALF_D]} castShadow receiveShadow>
        <boxGeometry args={[POND_HALF_W * 2 + curbW, curbH, curbW]} />
        <meshStandardMaterial color="#efe6d4" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0, curbH / 2 - 0.04, POND_HALF_D]} castShadow receiveShadow>
        <boxGeometry args={[POND_HALF_W * 2 + curbW, curbH, curbW]} />
        <meshStandardMaterial color="#efe6d4" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[-POND_HALF_W, curbH / 2 - 0.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[curbW, curbH, POND_HALF_D * 2 - curbW]} />
        <meshStandardMaterial color="#efe6d4" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[POND_HALF_W, curbH / 2 - 0.04, 0]} castShadow receiveShadow>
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

      {/* Central stepped stone island & stylized Phra Phirun (องค์พระพิรุณ) statue */}
      <group position={[0, 0.05, 0]}>
        <mesh ref={rippleRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.125, 0]}>
          <ringGeometry args={[2.15, 2.38, 28]} />
          <meshBasicMaterial color="#e9fbff" transparent opacity={0.45} />
        </mesh>

        {/* Stepped stone plinth */}
        <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.15, 2.45, 0.45, 8]} />
          <meshStandardMaterial color="#e8dfd0" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.38, 1.65, 0.45, 8]} />
          <meshStandardMaterial color="#f1e9da" roughness={0.82} flatShading />
        </mesh>
        {/* Lotus-tier pedestal */}
        <mesh position={[0, 1.12, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.85, 1.08, 0.56, 8]} />
          <meshStandardMaterial color="#e5dac6" roughness={0.8} flatShading />
        </mesh>
        <mesh position={[0, 1.46, 0]} castShadow>
          <cylinderGeometry args={[0.92, 0.78, 0.18, 10]} />
          <meshStandardMaterial color="#e8c872" roughness={0.45} metalness={0.3} flatShading />
        </mesh>

        {/* Stylized low-poly Phra Phirun statue (KU emerald-gold patina) */}
        <group position={[0, 1.56, 0]}>
          {/* Gold aura arch behind the statue */}
          <mesh position={[0, 1.35, -0.22]}>
            <torusGeometry args={[0.98, 0.06, 6, 18, Math.PI * 1.25]} />
            <meshStandardMaterial color="#e8c468" roughness={0.35} metalness={0.38} flatShading />
          </mesh>

          {/* Pleated lower garment (ผ้านุ่ง/โจงกระเบน) */}
          <mesh position={[0, 0.44, 0]} castShadow>
            <cylinderGeometry args={[0.32, 0.46, 0.88, 6]} />
            <meshStandardMaterial color="#3c8a66" roughness={0.48} metalness={0.22} flatShading />
          </mesh>
          {/* Gold belt sash */}
          <mesh position={[0, 0.86, 0]} castShadow>
            <cylinderGeometry args={[0.34, 0.36, 0.14, 6]} />
            <meshStandardMaterial color="#e8c468" roughness={0.35} metalness={0.38} flatShading />
          </mesh>

          {/* Torso & shoulders */}
          <mesh position={[0, 1.24, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.3, 0.68, 6]} />
            <meshStandardMaterial color="#469973" roughness={0.45} metalness={0.22} flatShading />
          </mesh>
          {/* Gold chest ornament (สังวาลย์) */}
          <mesh position={[0, 1.3, 0.04]} rotation={[0, 0, -0.6]}>
            <torusGeometry args={[0.36, 0.045, 5, 10]} />
            <meshStandardMaterial color="#f0cf75" roughness={0.3} metalness={0.45} flatShading />
          </mesh>

          {/* Arms */}
          <mesh position={[-0.46, 1.2, 0.05]} rotation={[0.25, 0, 0.28]} castShadow>
            <cylinderGeometry args={[0.09, 0.1, 0.62, 6]} />
            <meshStandardMaterial color="#469973" roughness={0.45} metalness={0.22} flatShading />
          </mesh>
          <mesh position={[0.46, 1.24, 0.08]} rotation={[-0.35, 0, -0.22]} castShadow>
            <cylinderGeometry args={[0.09, 0.1, 0.62, 6]} />
            <meshStandardMaterial color="#469973" roughness={0.45} metalness={0.22} flatShading />
          </mesh>

          {/* Stylized staff / rain scepter held on the right */}
          <mesh position={[0.58, 1.15, 0.18]} castShadow>
            <cylinderGeometry args={[0.04, 0.05, 2.1, 5]} />
            <meshStandardMaterial color="#e8c468" roughness={0.35} metalness={0.42} flatShading />
          </mesh>
          <mesh position={[0.58, 2.25, 0.18]} castShadow>
            <octahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial color="#7bd5e8" roughness={0.2} metalness={0.2} flatShading />
          </mesh>

          {/* Head */}
          <mesh position={[0, 1.82, 0]} castShadow>
            <dodecahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial color="#4ba179" roughness={0.42} metalness={0.22} flatShading />
          </mesh>

          {/* Tiered Thai pointed crown (ชฎา / มงกุฎ) */}
          <mesh position={[0, 2.06, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.28, 0.18, 6]} />
            <meshStandardMaterial color="#f0cf75" roughness={0.32} metalness={0.48} flatShading />
          </mesh>
          <mesh position={[0, 2.38, 0]} castShadow>
            <coneGeometry args={[0.18, 0.56, 6]} />
            <meshStandardMaterial color="#e8c468" roughness={0.3} metalness={0.5} flatShading />
          </mesh>
        </group>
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

function NaturalDirtPaths() {
  const stonesRef = useRef<THREE.InstancedMesh>(null)
  const dirtStones = useMemo(() => {
    const rand = seededRandom(404)
    const items: Array<{ x: number; z: number; rx: number; rz: number; rot: number; color: string }> = []
    const colors = ['#d6c3a5', '#ccb694', '#decba9', '#c9b492']
    // Soft organic stepping stones along left and right meadow trails (no curbs, no colliders)
    for (let z = -26; z <= 26; z += 2.6) {
      items.push({
        x: -ROAD_CENTER_X + (rand() - 0.5) * 1.4,
        z: z + (rand() - 0.5) * 0.5,
        rx: 1.4 + rand() * 0.6,
        rz: 1.0 + rand() * 0.45,
        rot: rand() * Math.PI,
        color: colors[Math.floor(rand() * colors.length)],
      })
      items.push({
        x: ROAD_CENTER_X + (rand() - 0.5) * 1.4,
        z: z + (rand() - 0.5) * 0.5,
        rx: 1.4 + rand() * 0.6,
        rz: 1.0 + rand() * 0.45,
        rot: rand() * Math.PI,
        color: colors[Math.floor(rand() * colors.length)],
      })
    }
    return items
  }, [])

  useEffect(() => {
    const mesh = stonesRef.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    dirtStones.forEach((p, idx) => {
      dummy.position.set(p.x, 0.005, p.z)
      dummy.rotation.set(-Math.PI / 2, 0, p.rot)
      dummy.scale.set(p.rx, p.rz, 1)
      dummy.updateMatrix()
      mesh.setMatrixAt(idx, dummy.matrix)
      color.set(p.color)
      mesh.setColorAt(idx, color)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [dirtStones])

  return (
    <group>
      {/* Subtle grass-blended dirt trails replacing former roads */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-ROAD_CENTER_X, -0.002, 0]} receiveShadow>
        <planeGeometry args={[ROAD_WIDTH * 0.72, 62]} />
        <meshStandardMaterial color="#cfe0b0" roughness={0.98} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ROAD_CENTER_X, -0.002, 0]} receiveShadow>
        <planeGeometry args={[ROAD_WIDTH * 0.72, 62]} />
        <meshStandardMaterial color="#cfe0b0" roughness={0.98} />
      </mesh>

      <instancedMesh ref={stonesRef} args={[undefined, undefined, dirtStones.length]} receiveShadow>
        <circleGeometry args={[1, 7]} />
        <meshStandardMaterial color="#ffffff" roughness={0.96} />
      </instancedMesh>
    </group>
  )
}

// Shared geometries & materials for PinkTrumpetTree (~28 trees reusing 8 geos + 6 mats)
const TRUMPET_TRUNK_GEO = new THREE.CylinderGeometry(0.22, 0.36, 3.0, 6)
const TRUMPET_BRANCH_R_GEO = new THREE.CylinderGeometry(0.1, 0.16, 1.25, 5)
const TRUMPET_BRANCH_L_GEO = new THREE.CylinderGeometry(0.09, 0.15, 1.15, 5)
const TRUMPET_CANOPY_MAIN_GEO = new THREE.IcosahedronGeometry(1.95, 1)
const TRUMPET_CANOPY_R_GEO = new THREE.DodecahedronGeometry(1.35, 0)
const TRUMPET_CANOPY_L_GEO = new THREE.DodecahedronGeometry(1.3, 0)
const TRUMPET_CANOPY_TOP_GEO = new THREE.IcosahedronGeometry(1.18, 0)
const TRUMPET_CANOPY_FRONT_GEO = new THREE.DodecahedronGeometry(1.05, 0)
const TRUMPET_TRUNK_MAT = new THREE.MeshStandardMaterial({ color: '#8f6c53', roughness: 0.92, flatShading: true })
const TRUMPET_PINK_MATS = PINK_PALETTE.map(
  (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.86, flatShading: true }),
)

function PinkTrumpetTree({ position, scale, rotation, colorOffset }: TreeData) {
  const m1 = TRUMPET_PINK_MATS[colorOffset % TRUMPET_PINK_MATS.length]
  const m2 = TRUMPET_PINK_MATS[(colorOffset + 1) % TRUMPET_PINK_MATS.length]
  const m3 = TRUMPET_PINK_MATS[(colorOffset + 2) % TRUMPET_PINK_MATS.length]
  const m4 = TRUMPET_PINK_MATS[(colorOffset + 3) % TRUMPET_PINK_MATS.length]

  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      {/* Tapered low-poly trunk */}
      <mesh position={[0, 1.5, 0]} geometry={TRUMPET_TRUNK_GEO} material={TRUMPET_TRUNK_MAT} castShadow receiveShadow />
      {/* Subtle side branches (no extra shadow draw needed under canopy) */}
      <mesh position={[0.42, 2.5, 0.12]} rotation={[0, 0, -0.58]} geometry={TRUMPET_BRANCH_R_GEO} material={TRUMPET_TRUNK_MAT} />
      <mesh position={[-0.38, 2.6, -0.18]} rotation={[0.2, 0, 0.52]} geometry={TRUMPET_BRANCH_L_GEO} material={TRUMPET_TRUNK_MAT} />

      {/* Lush pastel pink blossom canopy */}
      <mesh position={[0, 3.9, 0]} geometry={TRUMPET_CANOPY_MAIN_GEO} material={m1} castShadow receiveShadow />
      <mesh position={[1.25, 3.45, 0.35]} geometry={TRUMPET_CANOPY_R_GEO} material={m2} castShadow receiveShadow />
      <mesh position={[-1.18, 3.55, -0.3]} geometry={TRUMPET_CANOPY_L_GEO} material={m3} castShadow receiveShadow />
      <mesh position={[0.2, 4.7, -0.35]} geometry={TRUMPET_CANOPY_TOP_GEO} material={m4} receiveShadow />
      <mesh position={[-0.25, 3.4, 1.1]} geometry={TRUMPET_CANOPY_FRONT_GEO} material={m2} receiveShadow />
    </group>
  )
}

function PinkTrumpetAvenue() {
  const groundPetalsRef = useRef<THREE.InstancedMesh>(null)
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

  useEffect(() => {
    const mesh = groundPetalsRef.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    groundPetals.forEach((p, idx) => {
      dummy.position.set(p.pos[0], p.pos[1], p.pos[2])
      dummy.rotation.set(-Math.PI / 2, 0, p.rot)
      dummy.scale.setScalar(p.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(idx, dummy.matrix)
      color.set(p.color)
      mesh.setColorAt(idx, color)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [groundPetals])

  return (
    <group>
      {trees.map((tree, idx) => (
        <PinkTrumpetTree key={idx} {...tree} />
      ))}

      <instancedMesh ref={groundPetalsRef} args={[undefined, undefined, groundPetals.length]}>
        <circleGeometry args={[1, 5]} />
        <meshStandardMaterial color="#ffffff" roughness={0.9} />
      </instancedMesh>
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
  const { isPhotoMode } = useAppSettings()
  const { camera, gl } = useThree()
  const playerRef = useRef<THREE.Group>(null)
  const bodyBounceRef = useRef<THREE.Group>(null)
  const leftLegRef = useRef<THREE.Group>(null)
  const rightLegRef = useRef<THREE.Group>(null)
  const leftArmRef = useRef<THREE.Group>(null)
  const rightArmRef = useRef<THREE.Group>(null)

  const keysRef = useRef<Record<string, boolean>>({})
  const targetRotationY = useRef<number>(Math.PI)
  const walkPhaseRef = useRef<number>(0)
  const emoteTimeRef = useRef<number>(0)
  const camYawRef = useRef<number>(0.15)
  const camPitchRef = useRef<number>(0.46)
  const camDistRef = useRef<number>(12.4)
  const dragRef = useRef<{ active: boolean; pointerId: number; lastX: number; lastY: number }>({
    active: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
  })
  const moveVec = useMemo(() => new THREE.Vector3(), [])
  const desiredCamPos = useMemo(() => new THREE.Vector3(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(), [])

  const [playerName, setPlayerName] = useState(() => localPlayerState.name)
  const [avatar, setAvatar] = useState<AvatarConfig>(() => localPlayerState.avatar)
  const [isHoldingRod, setIsHoldingRod] = useState(Boolean(localPlayerState.isHoldingRod))
  const [isFishing, setIsFishing] = useState(Boolean(localPlayerState.isFishing))
  const [rodColor, setRodColor] = useState<string>(() => economyState.rodColor)
  const selfPointerDownRef = useRef<{ x: number; y: number } | null>(null)
  const [heldItemId, setHeldItemId] = useState<string | null>(localPlayerState.heldItemId ?? null)
  const [heldItemScale, setHeldItemScale] = useState<number | undefined>(
    localPlayerState.heldItemScale,
  )
  const [isOwner, setIsOwner] = useState<boolean>(Boolean(localPlayerState.isOwner))
  const [isShowingOff, setIsShowingOff] = useState(false)
  const [localEmoteState, setLocalEmoteState] = useState<PlayerEmote>(localPlayerState.emote)
  const [holdingRoleState, setHoldingRoleState] = useState<HoldingRole | null>(
    localPlayerState.holdingRole ?? null,
  )
  const [bubbleText, setBubbleText] = useState('')
  const [htmlReady, setHtmlReady] = useState(false)

  useEffect(() => {
    setRodColor(economyState.rodColor)
    return subscribeEconomy(() => {
      setRodColor((prev) => (prev === economyState.rodColor ? prev : economyState.rodColor))
    })
  }, [])

  // Defer local <Html> portal mount slightly to avoid React 19 + drei initial mount race
  useEffect(() => {
    const id = window.setTimeout(() => setHtmlReady(true), 120)
    return () => window.clearTimeout(id)
  }, [])

  useEffect(() => {
    let timer: number | null = null
    let showOffTimer: number | null = null
    const syncUi = () => {
      setPlayerName(localPlayerState.name)
      setAvatar(localPlayerState.avatar)
      setIsHoldingRod(Boolean(localPlayerState.isHoldingRod))
      setIsFishing(Boolean(localPlayerState.isFishing))
      setHeldItemId(localPlayerState.heldItemId ?? null)
      setHeldItemScale(localPlayerState.heldItemScale)
      setIsOwner(Boolean(localPlayerState.isOwner))
      setLocalEmoteState(localPlayerState.emote)
      setHoldingRoleState(localPlayerState.holdingRole ?? null)

      const holdingTwoHand =
        !localPlayerState.isHoldingRod &&
        (isFishItemId(localPlayerState.heldItemId) || isSecretItemId(localPlayerState.heldItemId))
      const showOffRemaining =
        holdingTwoHand && localPlayerState.showOffAt
          ? SHOW_OFF_DURATION_MS - (Date.now() - localPlayerState.showOffAt)
          : 0
      if (showOffTimer !== null) {
        window.clearTimeout(showOffTimer)
        showOffTimer = null
      }
      if (showOffRemaining > 0) {
        setIsShowingOff(true)
        showOffTimer = window.setTimeout(() => {
          setIsShowingOff(false)
          showOffTimer = null
        }, showOffRemaining)
      } else {
        setIsShowingOff(false)
      }

      const { chatText, chatTimestamp } = localPlayerState
      if (chatText && Date.now() - chatTimestamp < 5000) {
        setBubbleText(chatText)
        if (timer !== null) window.clearTimeout(timer)
        const remaining = Math.max(0, 5000 - (Date.now() - chatTimestamp))
        timer = window.setTimeout(() => setBubbleText(''), remaining)
      }
    }
    syncUi()
    const unsub = subscribeLocalUi(syncUi)
    return () => {
      unsub()
      if (timer !== null) window.clearTimeout(timer)
      if (showOffTimer !== null) window.clearTimeout(showOffTimer)
    }
  }, [])

  // Start facing down the pink trumpet avenue with the pond on the left
  const startPos = useMemo(() => new THREE.Vector3(ROAD_CENTER_X, 0, 18), [])

  useEffect(() => {
    const clearAllInputs = () => {
      keysRef.current = {}
      setVirtualMoveInput(0, 0)
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        clearAllInputs()
        return
      }
      // Never latch movement keys during OS/browser shortcuts (e.g. Alt+Tab, Ctrl+T, Ctrl+W)
      if (e.altKey || e.ctrlKey || e.metaKey) {
        clearAllInputs()
        return
      }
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
        code === 'ShiftRight' ||
        (code === 'Space' && Boolean(localPlayerState.isFlying && canLocalFly()))
      ) {
        e.preventDefault()
      }
      keysRef.current[code] = true
    }

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false
    }

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        clearAllInputs()
      }
    }

    const onVisibilityChange = () => {
      if (document.hidden) clearAllInputs()
    }

    const onContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      e.preventDefault()
    }

    window.addEventListener('keydown', onKeyDown)
    // Capture-phase keyup guarantees release even when inputs stop event propagation
    window.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('blur', clearAllInputs)
    window.addEventListener('pagehide', clearAllInputs)
    window.addEventListener('focusin', onFocusIn)
    window.addEventListener('contextmenu', onContextMenu)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('blur', clearAllInputs)
      window.removeEventListener('pagehide', clearAllInputs)
      window.removeEventListener('focusin', onFocusIn)
      window.removeEventListener('contextmenu', onContextMenu)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  // Right-click drag (mouse) or 1-finger drag (touch/iPad) to orbit camera + pinch/wheel zoom
  useEffect(() => {
    const dom = gl.domElement
    dom.style.touchAction = 'none'

    const activePointers = new Map<number, { x: number; y: number }>()
    let lastPinchDist: number | null = null

    const getPinchDist = (): number | null => {
      if (activePointers.size < 2) return null
      const iter = activePointers.values()
      const a = iter.next().value!
      const b = iter.next().value!
      return Math.hypot(b.x - a.x, b.y - a.y)
    }

    const onPointerDown = (e: PointerEvent) => {
      // Desktop mouse: right-click only. Touch / iPad / pen: 1-finger orbit, 2-finger pinch zoom.
      if (e.pointerType === 'mouse' && e.button !== 2) return
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (activePointers.size === 1) {
        dragRef.current = { active: true, pointerId: e.pointerId, lastX: e.clientX, lastY: e.clientY }
        lastPinchDist = null
      } else if (activePointers.size === 2) {
        dragRef.current.active = false
        lastPinchDist = getPinchDist()
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!activePointers.has(e.pointerId)) return
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY })

      if (activePointers.size >= 2) {
        const dist = getPinchDist()
        if (dist !== null && lastPinchDist !== null) {
          const deltaDist = dist - lastPinchDist
          camDistRef.current = THREE.MathUtils.clamp(camDistRef.current - deltaDist * 0.035, 5.5, 24)
        }
        lastPinchDist = dist
        return
      }

      const d = dragRef.current
      if (!d.active || e.pointerId !== d.pointerId) return
      const dx = e.clientX - d.lastX
      const dy = e.clientY - d.lastY
      d.lastX = e.clientX
      d.lastY = e.clientY
      camYawRef.current -= dx * 0.0032
      // Allow pitching below horizon (-1.18 rad ~ 68 deg upward) to gaze at aurora, stars & moon
      camPitchRef.current = THREE.MathUtils.clamp(camPitchRef.current + dy * 0.0028, -1.18, 1.15)
    }

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId)
      if (activePointers.size < 2) lastPinchDist = null
      if (e.pointerId === dragRef.current.pointerId) {
        dragRef.current.active = false
      }
      if (activePointers.size === 1) {
        const [remainingId, pos] = activePointers.entries().next().value!
        dragRef.current = { active: true, pointerId: remainingId, lastX: pos.x, lastY: pos.y }
      }
    }

    const onWheel = (e: WheelEvent) => {
      camDistRef.current = THREE.MathUtils.clamp(camDistRef.current + e.deltaY * 0.01, 5.5, 24)
    }

    dom.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    dom.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      dom.removeEventListener('wheel', onWheel)
    }
  }, [gl])

  // Set initial camera placement cleanly behind the player
  useEffect(() => {
    camera.position.set(startPos.x + 2.2, 6.2, startPos.z + 10.2)
    camera.lookAt(startPos.x - 1.5, 1.4, startPos.z - 6)
  }, [camera, startPos])

  useFrame((state, delta) => {
    const player = playerRef.current
    if (!player) return
    const dt = Math.min(delta, 0.05)

    const activeEl = document.activeElement as HTMLElement | null
    const typing = Boolean(activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA'))
    if (typing || document.hidden || !document.hasFocus()) {
      keysRef.current = {}
    }
    if (document.hidden) {
      setVirtualMoveInput(0, 0)
    }

    const keys = keysRef.current
    const keyMoveZ = typing ? 0 : (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0)
    const keyMoveX = typing ? 0 : (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0)
    const moveZ = keyMoveZ !== 0 ? keyMoveZ : virtualMoveInput.z
    const moveX = keyMoveX !== 0 ? keyMoveX : virtualMoveInput.x
    const isFlyingNow = Boolean(localPlayerState.isFlying && canLocalFly())
    const isFollowerHolding =
      !isFlyingNow &&
      Boolean(localPlayerState.holdingWithId) &&
      localPlayerState.holdingRole === 'follower'
    let isMoving = !isFollowerHolding && (moveX !== 0 || moveZ !== 0)
    const isRunning = Boolean(keys.ShiftLeft || keys.ShiftRight)
    const speed = isFlyingNow ? (isRunning ? 14.5 : 9.4) : isRunning ? 10.5 : 6.4

    if (pendingSeatTarget) {
      player.position.set(pendingSeatTarget.x, pendingSeatTarget.y, pendingSeatTarget.z)
      targetRotationY.current = pendingSeatTarget.rotationY
      player.rotation.y = pendingSeatTarget.rotationY
      setPendingSeatTarget(null)
    }

    const prevLocalX = player.position.x
    const prevLocalZ = player.position.z
    let followerLockedThisFrame = false

    if (isFollowerHolding && localPlayerState.holdingWithId) {
      const leaderId = localPlayerState.holdingWithId
      const rawLeader = remotePlayersMap.get(leaderId)
      const leaderGroup = remotePlayerGroupsMap.get(leaderId)

      if (rawLeader) {
        if (localPlayerState.emote !== 'idle') {
          setLocalEmote('idle')
        }

        // Step 2: Smooth Leader's pose in THIS exact tick (kPos=9, kYaw=8, clamped extrap <=0.12s)
        if (!heldLeaderPoseRef.initialized || heldLeaderPoseRef.id !== leaderId) {
          heldLeaderPoseRef.id = leaderId
          heldLeaderPoseRef.x = leaderGroup ? leaderGroup.position.x : rawLeader.x
          heldLeaderPoseRef.y = leaderGroup ? leaderGroup.position.y : rawLeader.y
          heldLeaderPoseRef.z = leaderGroup ? leaderGroup.position.z : rawLeader.z
          heldLeaderPoseRef.yaw = leaderGroup ? leaderGroup.rotation.y : rawLeader.rotationY
          heldLeaderPoseRef.speed = 0
          heldLeaderPoseRef.initialized = true
        }

        const prevLeaderX = heldLeaderPoseRef.x
        const prevLeaderZ = heldLeaderPoseRef.z
        const extrapDt = rawLeader.isMoving
          ? Math.min(0.12, Math.max(0, (Date.now() - rawLeader.lastSeen) * 0.001))
          : 0
        const targetLX = rawLeader.x + (rawLeader.vx ?? 0) * extrapDt
        const targetLY = rawLeader.y
        const targetLZ = rawLeader.z + (rawLeader.vz ?? 0) * extrapDt

        const ldx = targetLX - heldLeaderPoseRef.x
        const ldy = targetLY - heldLeaderPoseRef.y
        const ldz = targetLZ - heldLeaderPoseRef.z
        const lDistSq = ldx * ldx + ldy * ldy + ldz * ldz

        if (lDistSq > 16) {
          heldLeaderPoseRef.x = targetLX
          heldLeaderPoseRef.y = targetLY
          heldLeaderPoseRef.z = targetLZ
        } else if (lDistSq >= 0.0001) {
          const posAlpha = 1 - Math.exp(-9 * dt)
          heldLeaderPoseRef.x += ldx * posAlpha
          heldLeaderPoseRef.y += ldy * posAlpha
          heldLeaderPoseRef.z += ldz * posAlpha
        }

        const deltaYaw = Math.atan2(
          Math.sin(rawLeader.rotationY - heldLeaderPoseRef.yaw),
          Math.cos(rawLeader.rotationY - heldLeaderPoseRef.yaw),
        )
        if (Math.abs(deltaYaw) >= 0.002) {
          heldLeaderPoseRef.yaw += deltaYaw * (1 - Math.exp(-8 * dt))
        }

        const leaderSpeed =
          dt > 0
            ? Math.hypot(heldLeaderPoseRef.x - prevLeaderX, heldLeaderPoseRef.z - prevLeaderZ) / dt
            : 0
        heldLeaderPoseRef.speed = leaderSpeed

        // Apply directly to Leader's Three.js Group in this same frame
        if (leaderGroup) {
          leaderGroup.position.set(heldLeaderPoseRef.x, heldLeaderPoseRef.y, heldLeaderPoseRef.z)
          leaderGroup.rotation.y = heldLeaderPoseRef.yaw
        }
        smoothedPlayerTransforms.set(leaderId, {
          x: heldLeaderPoseRef.x,
          y: heldLeaderPoseRef.y,
          z: heldLeaderPoseRef.z,
          rotationY: heldLeaderPoseRef.yaw,
          speed: leaderSpeed,
        })

        // Step 3: Compute Follower directly from heldLeaderPoseRef (same tick, zero lag)
        const locked = getHandHoldFollowerPos(
          heldLeaderPoseRef.x,
          heldLeaderPoseRef.y,
          heldLeaderPoseRef.z,
          heldLeaderPoseRef.yaw,
        )
        const goalX = THREE.MathUtils.clamp(locked.x, -WORLD_LIMIT_X, WORLD_LIMIT_X)
        const goalZ = THREE.MathUtils.clamp(locked.z, WORLD_LIMIT_Z_MIN, WORLD_LIMIT_Z_MAX)
        player.position.set(goalX, locked.y, goalZ)
        player.rotation.y = locked.rotationY
        targetRotationY.current = locked.rotationY
        followerLockedThisFrame = true

        isMoving = leaderSpeed > 0.2
        if (isMoving) {
          walkPhaseRef.current += dt * Math.min(14, Math.max(6.5, leaderSpeed * 1.55))
          emoteTimeRef.current = 0
        } else {
          walkPhaseRef.current = 0
          emoteTimeRef.current += dt
        }
      }
    } else if (isFlyingNow) {
      if (heldLeaderPoseRef.initialized) {
        heldLeaderPoseRef.initialized = false
        heldLeaderPoseRef.id = ''
      }
      clearLocalOccupancy()
      if (localPlayerState.emote === 'sit' || localPlayerState.emote === 'sleep') {
        setLocalEmote('idle')
      }

      const flyUp = (!typing && keys.Space ? 1 : 0) + (virtualFlyInput.y > 0 ? virtualFlyInput.y : 0)
      const flyDown =
        (!typing && (keys.KeyC || keys.KeyQ) ? 1 : 0) +
        (virtualFlyInput.y < 0 ? -virtualFlyInput.y : 0)
      const vertInput = THREE.MathUtils.clamp(flyUp - flyDown, -1, 1)
      const vertSpeed = isRunning ? 10.5 : 7.2
      if (vertInput !== 0) {
        player.position.y = THREE.MathUtils.clamp(
          player.position.y + vertInput * vertSpeed * dt,
          0.45,
          28,
        )
      } else if (player.position.y < 1.1) {
        // Gentle takeoff hover when activating /fly on the ground
        player.position.y = THREE.MathUtils.lerp(player.position.y, 1.35, Math.min(1, dt * 6))
      }

      if (isMoving) {
        const yaw = camYawRef.current
        const fwdX = -Math.sin(yaw)
        const fwdZ = -Math.cos(yaw)
        const rightX = Math.cos(yaw)
        const rightZ = -Math.sin(yaw)
        moveVec.set(rightX * moveX - fwdX * moveZ, 0, rightZ * moveX - fwdZ * moveZ).normalize()
        player.position.x = THREE.MathUtils.clamp(
          player.position.x + moveVec.x * speed * dt,
          -WORLD_LIMIT_X,
          WORLD_LIMIT_X,
        )
        player.position.z = THREE.MathUtils.clamp(
          player.position.z + moveVec.z * speed * dt,
          WORLD_LIMIT_Z_MIN,
          WORLD_LIMIT_Z_MAX,
        )
        targetRotationY.current = Math.atan2(moveVec.x, moveVec.z)
      }
      walkPhaseRef.current = 0
      emoteTimeRef.current += dt
    } else {
      if (heldLeaderPoseRef.initialized) {
        heldLeaderPoseRef.initialized = false
        heldLeaderPoseRef.id = ''
      }
      if (isMoving) {
      clearLocalOccupancy()
      if (localPlayerState.emote !== 'idle') {
        setLocalEmote('idle')
      }
      if (player.position.y > 0.001) {
        player.position.y = THREE.MathUtils.lerp(player.position.y, 0, Math.min(1, dt * 16))
      } else {
        player.position.y = 0
      }
      const yaw = camYawRef.current
      const fwdX = -Math.sin(yaw)
      const fwdZ = -Math.cos(yaw)
      const rightX = Math.cos(yaw)
      const rightZ = -Math.sin(yaw)
      moveVec.set(rightX * moveX - fwdX * moveZ, 0, rightZ * moveX - fwdZ * moveZ).normalize()
      const nextX = THREE.MathUtils.clamp(player.position.x + moveVec.x * speed * dt, -WORLD_LIMIT_X, WORLD_LIMIT_X)
      const nextZ = THREE.MathUtils.clamp(player.position.z + moveVec.z * speed * dt, WORLD_LIMIT_Z_MIN, WORLD_LIMIT_Z_MAX)

      // Smoothly block walking into the rectangular pond water
      const pondPad = 0.9
      const inPondX = Math.abs(nextX) < POND_HALF_W + pondPad
      const inPondZ = Math.abs(nextZ) < POND_HALF_D + pondPad

      if (!(inPondX && inPondZ)) {
        const blocked = (x: number, z: number) =>
          isBlockedByChristmasZone(x, z) || isBlockedByGiftShop(x, z)
        if (!blocked(nextX, nextZ)) {
          player.position.x = nextX
          player.position.z = nextZ
        } else if (!blocked(nextX, player.position.z)) {
          player.position.x = nextX
        } else if (!blocked(player.position.x, nextZ)) {
          player.position.z = nextZ
        }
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
      emoteTimeRef.current = 0
    } else {
      if (localPlayerState.isFishing && activeBobberTarget) {
        const dx = activeBobberTarget.x - player.position.x
        const dz = activeBobberTarget.z - player.position.z
        targetRotationY.current = Math.atan2(dx, dz)
      }
      walkPhaseRef.current = 0
      emoteTimeRef.current += dt
    }
    }

    // Smooth shortest-angle character rotation (skip when already locked to Leader this frame)
    if (!followerLockedThisFrame) {
      const angleDiff = Math.atan2(
        Math.sin(targetRotationY.current - player.rotation.y),
        Math.cos(targetRotationY.current - player.rotation.y),
      )
      player.rotation.y += angleDiff * Math.min(1, dt * 12)
    }

    // Walk / Emote animation
    const t = emoteTimeRef.current
    const emote = localPlayerState.emote
    let bob = 0
    let bodyRotX = 0
    let bodyRotZ = 0
    let leftLegX = 0
    let rightLegX = 0
    let leftArmX = 0
    let rightArmX = 0
    let leftArmZ = 0
    let rightArmZ = 0

    if (isFlyingNow) {
      bob = Math.sin(state.clock.elapsedTime * 3.4) * 0.1
      bodyRotX = isMoving ? 0.18 : 0.04
      leftLegX = 0.22
      rightLegX = 0.34
      leftArmX = -0.15
      rightArmX = -0.15
      leftArmZ = -0.45 + Math.sin(state.clock.elapsedTime * 3.4) * 0.08
      rightArmZ = 0.45 - Math.sin(state.clock.elapsedTime * 3.4) * 0.08
    } else if (isMoving) {
      const swing = Math.sin(walkPhaseRef.current) * 0.65
      bob = Math.abs(Math.sin(walkPhaseRef.current)) * 0.1
      leftLegX = swing
      rightLegX = -swing
      leftArmX = -swing * 0.85
      rightArmX = swing * 0.85
    } else if (emote === 'wave') {
      rightArmX = -0.2
      rightArmZ = 2.55 + Math.sin(t * 9) * 0.35
      bob = Math.sin(t * 4) * 0.03
    } else if (emote === 'dance') {
      bob = Math.abs(Math.sin(t * 7)) * 0.18
      bodyRotZ = Math.sin(t * 3.5) * 0.12
      leftArmX = -0.25
      rightArmX = -0.25
      leftArmZ = -2.2 + Math.sin(t * 7) * 0.5
      rightArmZ = 2.2 - Math.sin(t * 7) * 0.5
      leftLegX = Math.sin(t * 7) * 0.25
      rightLegX = -Math.sin(t * 7) * 0.25
    } else if (emote === 'dance2') {
      // Bouncy alternating cute wiggle dance
      bob = Math.abs(Math.sin(t * 8.5)) * 0.14
      bodyRotZ = Math.sin(t * 4.25) * 0.18
      leftArmX = -0.5 + Math.sin(t * 8.5) * 0.6
      rightArmX = -0.5 - Math.sin(t * 8.5) * 0.6
      leftArmZ = -0.95 - Math.max(0, Math.sin(t * 8.5)) * 1.15
      rightArmZ = 0.95 + Math.max(0, -Math.sin(t * 8.5)) * 1.15
      leftLegX = Math.sin(t * 4.25) * 0.2
      rightLegX = -Math.sin(t * 4.25) * 0.2
    } else if (emote === 'sit') {
      bob = -0.28
      leftLegX = -Math.PI / 2.2
      rightLegX = -Math.PI / 2.2
      leftArmX = -0.25
      rightArmX = -0.25
    } else if (emote === 'sleep') {
      // Lay flat on the ground with gentle breathing sway
      bodyRotX = -Math.PI / 2
      bob = 0.26 + Math.sin(t * 2.1) * 0.015
      leftArmZ = -0.22 + Math.sin(t * 2.1) * 0.04
      rightArmZ = 0.22 - Math.sin(t * 2.1) * 0.04
      leftLegX = 0.08
      rightLegX = -0.06
    } else if (emote === 'cheer') {
      bob = Math.abs(Math.sin(t * 7.5)) * 0.26
      leftArmX = -0.2
      rightArmX = -0.2
      leftArmZ = -2.75 + Math.sin(t * 10) * 0.22
      rightArmZ = 2.75 - Math.sin(t * 10) * 0.22
      leftLegX = -Math.abs(Math.sin(t * 7.5)) * 0.22
      rightLegX = -Math.abs(Math.sin(t * 7.5)) * 0.22
    } else if (emote === 'love') {
      bob = Math.sin(t * 4) * 0.04
      bodyRotX = 0.08
      leftArmX = -1.15 + Math.sin(t * 3.5) * 0.08
      rightArmX = -1.15 + Math.sin(t * 3.5) * 0.08
      leftArmZ = 0.28
      rightArmZ = -0.28
    } else if (player.position.y > 0.001) {
      player.position.y = THREE.MathUtils.lerp(player.position.y, 0, Math.min(1, dt * 16))
    } else {
      player.position.y = 0
    }

    // Lead-follow hand-holding arm pose:
    // Leader reaches rightArm backward (+X/back); Follower reaches leftArm forward toward Leader's hand.
    if (localPlayerState.holdingWithId) {
      const holdBob = Math.sin(state.clock.elapsedTime * 5) * 0.06
      if (localPlayerState.holdingRole === 'leader') {
        rightArmX = 0.50 + holdBob
        rightArmZ = -0.14
      } else if (localPlayerState.holdingRole === 'follower') {
        leftArmX = -0.52 + holdBob
        leftArmZ = 0.32
      }
    }

    const holdingTwoHandNow =
      !localPlayerState.isHoldingRod &&
      (isFishItemId(localPlayerState.heldItemId) || isSecretItemId(localPlayerState.heldItemId))
    const showingOffNow =
      holdingTwoHandNow &&
      Boolean(localPlayerState.showOffAt && Date.now() - localPlayerState.showOffAt < SHOW_OFF_DURATION_MS)

    if (showingOffNow) {
      leftArmX = -2.85
      rightArmX = -2.85
      leftArmZ = 0.16
      rightArmZ = -0.16
      if (!isMoving && emote !== 'sit') bob = Math.abs(Math.sin(t * 6)) * 0.08
    } else if (holdingTwoHandNow) {
      // Two-hand hold pose at chest level (works while standing, walking, or sitting)
      leftArmX = -1.05
      rightArmX = -1.05
      leftArmZ = 0.22
      rightArmZ = -0.22
    } else if (!isMoving && localPlayerState.isFishing) {
      rightArmX = -0.82 + Math.sin(t * 2.5) * 0.04
      rightArmZ = -0.06
    } else if (!isMoving && (localPlayerState.isHoldingRod || localPlayerState.heldItemId) && emote === 'idle') {
      rightArmX = -0.35
    }

    if (bodyBounceRef.current) {
      bodyBounceRef.current.position.y = THREE.MathUtils.lerp(bodyBounceRef.current.position.y, bob, dt * 14)
      bodyBounceRef.current.rotation.x = THREE.MathUtils.lerp(bodyBounceRef.current.rotation.x, bodyRotX, dt * 12)
      bodyBounceRef.current.rotation.z = THREE.MathUtils.lerp(bodyBounceRef.current.rotation.z, bodyRotZ, dt * 14)
    }
    if (leftLegRef.current && rightLegRef.current && leftArmRef.current && rightArmRef.current) {
      leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, leftLegX, dt * 14)
      rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, rightLegX, dt * 14)
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, leftArmX, dt * 14)
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, rightArmX, dt * 14)
      leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, leftArmZ, dt * 14)
      rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, rightArmZ, dt * 14)
    }

    // Smooth orbit third-person follow camera around the player (supports gazing up at sky/aurora)
    const isPortraitWardrobe =
      wardrobeOpen && (window.innerWidth <= 768 || window.innerHeight > window.innerWidth)
    const yaw = camYawRef.current
    const pitch = isPortraitWardrobe ? Math.min(camPitchRef.current, 0.28) : camPitchRef.current
    const dist = isPortraitWardrobe ? Math.min(camDistRef.current, 6.4) : camDistRef.current
    const baseLookY = isPortraitWardrobe ? 0.55 : 1.35
    const lookUpLift = pitch < 0 ? Math.sin(-pitch) * dist * 1.15 : 0
    const lookY = baseLookY + lookUpLift
    const cosPitch = Math.cos(pitch)
    const rawCamY = player.position.y + baseLookY + Math.sin(pitch) * dist
    desiredCamPos.set(
      player.position.x + Math.sin(yaw) * cosPitch * dist,
      Math.max(0.45, rawCamY),
      player.position.z + Math.cos(yaw) * cosPitch * dist,
    )
    // Step 4: While locked to Leader, update camera directly (zero extra lerp phase lag)
    if (followerLockedThisFrame) {
      camera.position.copy(desiredCamPos)
    } else {
      camera.position.lerp(desiredCamPos, Math.min(1, dt * 8))
    }

    lookTarget.set(player.position.x, player.position.y + lookY, player.position.z)
    camera.lookAt(lookTarget)

    const localSpeed = dt > 0 ? Math.hypot(player.position.x - prevLocalX, player.position.z - prevLocalZ) / dt : 0
    const myId = getLocalIdentity()
    if (myId) {
      smoothedPlayerTransforms.set(myId, {
        x: player.position.x,
        y: player.position.y,
        z: player.position.z,
        rotationY: player.rotation.y,
        speed: localSpeed,
      })
    }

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
      {/* Invisible click hitbox to tap own character and open status card (ignores orbit drags) */}
      <mesh
        position={[0, 1.05, 0]}
        onPointerDown={(e) => {
          if (e.button === 2 || isPhotoMode) return
          selfPointerDownRef.current = { x: e.clientX, y: e.clientY }
        }}
        onClick={(e) => {
          if (e.button === 2 || isPhotoMode) return
          const start = selfPointerDownRef.current
          selfPointerDownRef.current = null
          if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) return
          e.stopPropagation()
          setSelectedProfileId(SELF_PROFILE_ID)
        }}
      >
        <boxGeometry args={[0.9, 2.05, 0.72]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <AvatarMesh
        avatar={avatar}
        bodyBounceRef={bodyBounceRef}
        leftLegRef={leftLegRef}
        rightLegRef={rightLegRef}
        leftArmRef={leftArmRef}
        rightArmRef={rightArmRef}
        isHoldingRod={isHoldingRod}
        isFishing={isFishing}
        rodColor={rodColor}
        heldItemId={heldItemId}
        heldItemScale={heldItemScale}
        isShowingOff={isShowingOff}
        showHearts={holdingRoleState === 'leader' || localEmoteState === 'love'}
        heartAnchor={
          holdingRoleState === 'leader' ? [0.37, 0.96, -0.24] : [0, 1.55, 0.38]
        }
      />

      {/* Name Tag (CanvasTexture sprite) */}
      {!isPhotoMode && (
        <PlayerNameSprite
          name={playerName || 'ผู้เล่น'}
          isOwner={isOwner}
          position={[0, 2.52, 0]}
        />
      )}

      {/* Speech Bubble */}
      {htmlReady && !isPhotoMode && bubbleText && (
        <Html
          position={[0, 3.05, 0]}
          center
          distanceFactor={9.5}
          wrapperClass="html-pass-through"
          style={{ pointerEvents: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
        >
          <div style={{ position: 'relative', pointerEvents: 'none', width: 'max-content', maxWidth: 168 }}>
            <div
              style={{
                width: 'max-content',
                maxWidth: 168,
                padding: '4px 10px',
                borderRadius: 10,
                background: 'rgba(18, 25, 34, 0.72)',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                color: '#f1f5f9',
                fontSize: 11.5,
                fontWeight: 500,
                lineHeight: 1.32,
                textAlign: 'center',
                whiteSpace: 'normal',
                overflowWrap: 'anywhere',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.16)',
              }}
            >
              {bubbleText}
            </div>
            <div
              style={{
                position: 'absolute',
                left: '50%',
                bottom: -4,
                width: 7,
                height: 7,
                background: 'rgba(18, 25, 34, 0.72)',
                borderRight: '1px solid rgba(255, 255, 255, 0.16)',
                borderBottom: '1px solid rgba(255, 255, 255, 0.16)',
                transform: 'translateX(-50%) rotate(45deg)',
              }}
            />
          </div>
        </Html>
      )}
    </group>
  )
}

function SceneContent() {
  return (
    <>
      <SkyAtmosphere />
      <SkyClouds />
      <GroundAndHills />
      <PhraPhirunPond />
      <NaturalDirtPaths />
      <PinkTrumpetAvenue />
      <FallingPetals />
      <CampusProps />
      <Fireflies />
      <InteractableChairs />
      <ParkAttractions />
      <BoardGamesScene />
      <NoticeBoardsScene />
      <ChatBoardScene />
      <ParkElephants />
      <FishingRodStand />
      <FishShopStall />
      <GiftShopScene />
      <PondFishingSystem />
      <ChristmasCabinZone />
      <ChristmasLeaderboards />
      <PlayerCharacter />
      <RemotePlayers />
    </>
  )
}

function OccupancyToast() {
  const [notice, setNotice] = useState<string | null>(null)
  useEffect(() => {
    return subscribeOccupancyNotice(setNotice)
  }, [])
  if (!notice) return null
  return (
    <div
      style={{
        position: 'fixed',
        top: 64,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 960,
        padding: '6px 14px',
        borderRadius: 999,
        background: 'rgba(255, 252, 248, 0.96)',
        border: '1.5px solid rgba(239, 68, 68, 0.45)',
        color: '#b91c1c',
        fontSize: 12.5,
        fontWeight: 700,
        whiteSpace: 'nowrap',
        boxShadow: '0 6px 18px rgba(0, 0, 0, 0.14)',
        pointerEvents: 'none',
      }}
    >
      {notice}
    </div>
  )
}

export default function App() {
  const { isPhotoMode } = useAppSettings()

  return (
    <div className={`app-shell${isPhotoMode ? ' photo-mode-active' : ''}`}>
      <BgmAudioController />

      {!isPhotoMode && (
        <>
          <div className="top-left-hud">
            <div className="hud-badge">
              <p className="hud-subtitle">สระพระพิรุณ &amp; ถนนชมพูพันธุ์ทิพย์</p>
            </div>
            <MoneyBadge />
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
        </>
      )}

      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ fov: 46, near: 0.1, far: 260 }}
        style={{ width: '100vw', height: '100dvh', display: 'block', touchAction: 'none' }}
      >
        <SceneContent />
      </Canvas>

      {!isPhotoMode && <MobileControls />}
      {!isPhotoMode && <BottomHud />}

      <div className="top-right-hud">
        {/* Keep VoiceChat mounted so LiveKit stays connected during Photo Mode; hidden via CSS */}
        <VoiceChat />
        {!isPhotoMode && (
          <>
            <OwnerCommandButton />
            <InventoryButton />
            <WardrobeModal />
          </>
        )}
        <PhotoModeButton />
        {!isPhotoMode && <SettingsButtonAndPopover />}
      </div>

      {!isPhotoMode && (
        <>
          <FishingActionButton />
          <FishShowOffButton />
          <CatchToast />
          <OccupancyToast />
          <BoardGameModal />
          <NoticeBoardModal />
          <ChatBoardModal />
          <InventoryModal />
          <FishShopModal />
          <GiftShopModal />
          <PlayerProfileModal />
          <HandHoldHud />
          <OwnerCommandModal />
          <FlightControlsHud />
        </>
      )}

      {/* Keep GiftInteractionHud mounted so incoming gifts are always received even in Photo Mode */}
      <GiftInteractionHud />
      <InAppBrowserBanner />
      <PwaInstallModal />
    </div>
  )
}
