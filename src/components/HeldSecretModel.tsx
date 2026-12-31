import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import HeldFishModel from './HeldFishModel'

interface HeldSecretModelProps {
  itemId: string
  scale?: number
  isShowingOff?: boolean
}

const NOOP_RAYCAST = () => null

// Shared lightweight geometries & materials (zero allocations per render, no pointLight)
const LEG_GEO = new THREE.CylinderGeometry(0.22, 0.24, 0.96, 6)
const TOE_GEO = new THREE.BoxGeometry(0.26, 0.1, 0.12)
const ELEPHANT_BODY_GEO = new THREE.DodecahedronGeometry(0.88, 1)
const ELEPHANT_HEAD_GEO = new THREE.DodecahedronGeometry(0.58, 1)
const EYE_GEO = new THREE.BoxGeometry(0.09, 0.09, 0.05)
const CHEEK_GEO = new THREE.BoxGeometry(0.1, 0.06, 0.04)
const EAR_GEO = new THREE.BoxGeometry(0.66, 0.82, 0.1)
const INNER_EAR_GEO = new THREE.BoxGeometry(0.42, 0.52, 0.02)
const TUSK_MOM_GEO = new THREE.ConeGeometry(0.075, 0.48, 5)
const TUSK_BABY_GEO = new THREE.ConeGeometry(0.045, 0.22, 5)
const TRUNK_TOP_GEO = new THREE.CylinderGeometry(0.16, 0.13, 0.52, 6)
const TRUNK_MID_GEO = new THREE.CylinderGeometry(0.125, 0.095, 0.44, 6)
const TRUNK_TIP_GEO = new THREE.CylinderGeometry(0.09, 0.08, 0.22, 6)
const TAIL_GEO = new THREE.CylinderGeometry(0.04, 0.06, 0.58, 5)

const MOM_BODY_MAT = new THREE.MeshStandardMaterial({ color: '#96abc0', roughness: 0.88, flatShading: true })
const MOM_EAR_MAT = new THREE.MeshStandardMaterial({ color: '#869db3', roughness: 0.88, flatShading: true })
const BABY_BODY_MAT = new THREE.MeshStandardMaterial({ color: '#b2c4d4', roughness: 0.88, flatShading: true })
const BABY_EAR_MAT = new THREE.MeshStandardMaterial({ color: '#a4b8ca', roughness: 0.88, flatShading: true })
const INNER_EAR_MAT = new THREE.MeshStandardMaterial({ color: '#e9b9c8', roughness: 0.9 })
const TOE_MAT = new THREE.MeshStandardMaterial({ color: '#e8e2d5', roughness: 0.85, flatShading: true })
const DARK_EYE_MAT = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.5 })
const CHEEK_MAT = new THREE.MeshStandardMaterial({ color: '#f5b3cb', roughness: 0.9 })
const TUSK_MAT = new THREE.MeshStandardMaterial({ color: '#fff9eb', roughness: 0.65, flatShading: true })

// Snowman shared geo/mat
const SNOW_BOT_GEO = new THREE.DodecahedronGeometry(0.48, 1)
const SNOW_TOP_GEO = new THREE.DodecahedronGeometry(0.34, 1)
const SCARF_GEO = new THREE.TorusGeometry(0.28, 0.06, 6, 12)
const CARROT_GEO = new THREE.ConeGeometry(0.06, 0.24, 5)
const SNOW_EYE_GEO = new THREE.SphereGeometry(0.04, 6, 6)
const SNOW_MAT = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.92, flatShading: true })
const SNOW_WHITE_MAT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, flatShading: true })
const RED_MAT = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.8 })
const ORANGE_MAT = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.8 })

// Mini Christmas Tree shared geo/mat
const TREE_TRUNK_GEO = new THREE.CylinderGeometry(0.16, 0.22, 0.55, 6)
const TREE_CONE_1 = new THREE.ConeGeometry(0.92, 0.88, 8)
const TREE_CONE_2 = new THREE.ConeGeometry(0.72, 0.8, 8)
const TREE_CONE_3 = new THREE.ConeGeometry(0.52, 0.72, 8)
const TREE_CONE_4 = new THREE.ConeGeometry(0.32, 0.6, 8)
const TREE_STAR_GEO = new THREE.OctahedronGeometry(0.18, 0)
const TREE_BAUBLE_GEO = new THREE.SphereGeometry(0.07, 6, 6)
const TRUNK_MAT = new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.92, flatShading: true })
const TREE_GREEN_1 = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.86, flatShading: true })
const TREE_GREEN_2 = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.86, flatShading: true })
const TREE_GREEN_3 = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.86, flatShading: true })
const GOLD_STAR_MAT = new THREE.MeshStandardMaterial({
  color: '#fde047',
  emissive: '#fbbf24',
  emissiveIntensity: 0.9,
  roughness: 0.25,
  metalness: 0.5,
})
const BAUBLE_GOLD_MAT = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.3, metalness: 0.6 })
const BAUBLE_BLUE_MAT = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.3, metalness: 0.6 })

// Phra Phirun pure visual shared geometries & materials (matching central pond statue, no hitbox/pointLight)
const PHIRUN_AURA_GEO = new THREE.TorusGeometry(0.98, 0.06, 6, 18, Math.PI * 1.25)
const PHIRUN_LOWER_GEO = new THREE.CylinderGeometry(0.32, 0.46, 0.88, 6)
const PHIRUN_BELT_GEO = new THREE.CylinderGeometry(0.34, 0.36, 0.14, 6)
const PHIRUN_TORSO_GEO = new THREE.CylinderGeometry(0.42, 0.3, 0.68, 6)
const PHIRUN_SASH_GEO = new THREE.TorusGeometry(0.36, 0.045, 5, 10)
const PHIRUN_ARM_GEO = new THREE.CylinderGeometry(0.09, 0.1, 0.62, 6)
const PHIRUN_STAFF_GEO = new THREE.CylinderGeometry(0.04, 0.05, 2.1, 5)
const PHIRUN_CRYSTAL_GEO = new THREE.OctahedronGeometry(0.14, 0)
const PHIRUN_HEAD_GEO = new THREE.DodecahedronGeometry(0.26, 0)
const PHIRUN_CROWN_BASE_GEO = new THREE.CylinderGeometry(0.22, 0.28, 0.18, 6)
const PHIRUN_CROWN_TOP_GEO = new THREE.ConeGeometry(0.18, 0.56, 6)
const PHIRUN_GOLD_MAT = new THREE.MeshStandardMaterial({ color: '#e8c468', roughness: 0.35, metalness: 0.42, flatShading: true })
const PHIRUN_GOLD_BRIGHT_MAT = new THREE.MeshStandardMaterial({ color: '#f0cf75', roughness: 0.3, metalness: 0.48, flatShading: true })
const PHIRUN_PATINA_DARK_MAT = new THREE.MeshStandardMaterial({ color: '#3c8a66', roughness: 0.48, metalness: 0.22, flatShading: true })
const PHIRUN_PATINA_MAT = new THREE.MeshStandardMaterial({ color: '#469973', roughness: 0.45, metalness: 0.22, flatShading: true })
const PHIRUN_HEAD_MAT = new THREE.MeshStandardMaterial({ color: '#4ba179', roughness: 0.42, metalness: 0.22, flatShading: true })
const PHIRUN_CRYSTAL_MAT = new THREE.MeshStandardMaterial({ color: '#7bd5e8', roughness: 0.2, metalness: 0.2, flatShading: true })

function HeldPhraPhirunVisual() {
  return (
    <group>
      <mesh geometry={PHIRUN_AURA_GEO} material={PHIRUN_GOLD_MAT} position={[0, 1.35, -0.22]} raycast={NOOP_RAYCAST} />
      <mesh geometry={PHIRUN_LOWER_GEO} material={PHIRUN_PATINA_DARK_MAT} position={[0, 0.44, 0]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={PHIRUN_BELT_GEO} material={PHIRUN_GOLD_MAT} position={[0, 0.86, 0]} raycast={NOOP_RAYCAST} />
      <mesh geometry={PHIRUN_TORSO_GEO} material={PHIRUN_PATINA_MAT} position={[0, 1.24, 0]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={PHIRUN_SASH_GEO} material={PHIRUN_GOLD_BRIGHT_MAT} position={[0, 1.3, 0.04]} rotation={[0, 0, -0.6]} raycast={NOOP_RAYCAST} />
      <mesh geometry={PHIRUN_ARM_GEO} material={PHIRUN_PATINA_MAT} position={[-0.46, 1.2, 0.05]} rotation={[0.25, 0, 0.28]} raycast={NOOP_RAYCAST} />
      <mesh geometry={PHIRUN_ARM_GEO} material={PHIRUN_PATINA_MAT} position={[0.46, 1.24, 0.08]} rotation={[-0.35, 0, -0.22]} raycast={NOOP_RAYCAST} />
      <mesh geometry={PHIRUN_STAFF_GEO} material={PHIRUN_GOLD_MAT} position={[0.58, 1.15, 0.18]} raycast={NOOP_RAYCAST} />
      <mesh geometry={PHIRUN_CRYSTAL_GEO} material={PHIRUN_CRYSTAL_MAT} position={[0.58, 2.25, 0.18]} raycast={NOOP_RAYCAST} />
      <mesh geometry={PHIRUN_HEAD_GEO} material={PHIRUN_HEAD_MAT} position={[0, 1.82, 0]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={PHIRUN_CROWN_BASE_GEO} material={PHIRUN_GOLD_BRIGHT_MAT} position={[0, 2.06, 0]} raycast={NOOP_RAYCAST} />
      <mesh geometry={PHIRUN_CROWN_TOP_GEO} material={PHIRUN_GOLD_MAT} position={[0, 2.38, 0]} raycast={NOOP_RAYCAST} />
    </group>
  )
}

function HeldElephantVisual({ isBaby }: { isBaby: boolean }) {
  const bodyMat = isBaby ? BABY_BODY_MAT : MOM_BODY_MAT
  const earMat = isBaby ? BABY_EAR_MAT : MOM_EAR_MAT
  const tuskGeo = isBaby ? TUSK_BABY_GEO : TUSK_MOM_GEO
  return (
    <group rotation={[0, 0.45, 0]}>
      {[
        [-0.45, 0.48, 0.52],
        [0.45, 0.48, 0.52],
        [-0.45, 0.48, -0.55],
        [0.45, 0.48, -0.55],
      ].map(([lx, ly, lz], i) => (
        <group key={i} position={[lx, ly, lz]}>
          <mesh geometry={LEG_GEO} material={bodyMat} raycast={NOOP_RAYCAST} castShadow />
          <mesh geometry={TOE_GEO} material={TOE_MAT} position={[0, -0.42, 0.16]} raycast={NOOP_RAYCAST} />
        </group>
      ))}
      <mesh
        geometry={ELEPHANT_BODY_GEO}
        material={bodyMat}
        position={[0, 1.24, 0]}
        scale={[1, 0.92, 1.28]}
        raycast={NOOP_RAYCAST}
        castShadow
      />
      <mesh
        geometry={TAIL_GEO}
        material={earMat}
        position={[0, 1.15, -1.16]}
        rotation={[0.38, 0, 0]}
        raycast={NOOP_RAYCAST}
      />
      <group position={[0, 1.56, 0.98]}>
        <mesh geometry={ELEPHANT_HEAD_GEO} material={bodyMat} raycast={NOOP_RAYCAST} castShadow />
        <mesh geometry={EYE_GEO} material={DARK_EYE_MAT} position={[-0.26, 0.1, 0.46]} raycast={NOOP_RAYCAST} />
        <mesh geometry={EYE_GEO} material={DARK_EYE_MAT} position={[0.26, 0.1, 0.46]} raycast={NOOP_RAYCAST} />
        <mesh geometry={CHEEK_GEO} material={CHEEK_MAT} position={[-0.36, -0.02, 0.4]} raycast={NOOP_RAYCAST} />
        <mesh geometry={CHEEK_GEO} material={CHEEK_MAT} position={[0.36, -0.02, 0.4]} raycast={NOOP_RAYCAST} />
        <mesh
          geometry={tuskGeo}
          material={TUSK_MAT}
          position={[-0.24, -0.22, 0.52]}
          rotation={[0.75, -0.15, 0]}
          raycast={NOOP_RAYCAST}
        />
        <mesh
          geometry={tuskGeo}
          material={TUSK_MAT}
          position={[0.24, -0.22, 0.52]}
          rotation={[0.75, 0.15, 0]}
          raycast={NOOP_RAYCAST}
        />
        <group position={[-0.5, 0.06, -0.05]} rotation={[0, 0.22, 0]}>
          <mesh geometry={EAR_GEO} material={earMat} position={[-0.34, -0.06, 0]} raycast={NOOP_RAYCAST} />
          <mesh geometry={INNER_EAR_GEO} material={INNER_EAR_MAT} position={[-0.32, -0.08, 0.055]} raycast={NOOP_RAYCAST} />
        </group>
        <group position={[0.5, 0.06, -0.05]} rotation={[0, -0.22, 0]}>
          <mesh geometry={EAR_GEO} material={earMat} position={[0.34, -0.06, 0]} raycast={NOOP_RAYCAST} />
          <mesh geometry={INNER_EAR_GEO} material={INNER_EAR_MAT} position={[0.32, -0.08, 0.055]} raycast={NOOP_RAYCAST} />
        </group>
        <group position={[0, -0.06, 0.5]}>
          <mesh geometry={TRUNK_TOP_GEO} material={bodyMat} position={[0, -0.24, 0.1]} rotation={[0.22, 0, 0]} raycast={NOOP_RAYCAST} />
          <mesh geometry={TRUNK_MID_GEO} material={bodyMat} position={[0, -0.62, 0.22]} rotation={[0.36, 0, 0]} raycast={NOOP_RAYCAST} />
          <mesh geometry={TRUNK_TIP_GEO} material={earMat} position={[0, -0.84, 0.36]} rotation={[0.85, 0, 0]} raycast={NOOP_RAYCAST} />
        </group>
      </group>
    </group>
  )
}

function HeldSnowmanVisual() {
  return (
    <group>
      <mesh geometry={SNOW_BOT_GEO} material={SNOW_MAT} position={[0, 0.38, 0]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={SNOW_TOP_GEO} material={SNOW_WHITE_MAT} position={[0, 0.95, 0]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={SCARF_GEO} material={RED_MAT} position={[0, 0.72, 0]} raycast={NOOP_RAYCAST} />
      <mesh geometry={CARROT_GEO} material={ORANGE_MAT} position={[0, 0.95, 0.36]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST} />
      <mesh geometry={SNOW_EYE_GEO} material={DARK_EYE_MAT} position={[-0.12, 1.04, 0.28]} raycast={NOOP_RAYCAST} />
      <mesh geometry={SNOW_EYE_GEO} material={DARK_EYE_MAT} position={[0.12, 1.04, 0.28]} raycast={NOOP_RAYCAST} />
    </group>
  )
}

function HeldXmasTreeVisual() {
  return (
    <group>
      <mesh geometry={TREE_TRUNK_GEO} material={TRUNK_MAT} position={[0, 0.28, 0]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={TREE_CONE_1} material={TREE_GREEN_1} position={[0, 0.85, 0]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={TREE_CONE_2} material={TREE_GREEN_2} position={[0, 1.38, 0]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={TREE_CONE_3} material={TREE_GREEN_3} position={[0, 1.85, 0]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={TREE_CONE_4} material={TREE_GREEN_2} position={[0, 2.26, 0]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={TREE_STAR_GEO} material={GOLD_STAR_MAT} position={[0, 2.66, 0]} raycast={NOOP_RAYCAST} />
      <mesh geometry={TREE_BAUBLE_GEO} material={RED_MAT} position={[0.55, 0.75, 0.38]} raycast={NOOP_RAYCAST} />
      <mesh geometry={TREE_BAUBLE_GEO} material={BAUBLE_GOLD_MAT} position={[-0.5, 0.8, 0.42]} raycast={NOOP_RAYCAST} />
      <mesh geometry={TREE_BAUBLE_GEO} material={BAUBLE_BLUE_MAT} position={[0.36, 1.32, 0.36]} raycast={NOOP_RAYCAST} />
      <mesh geometry={TREE_BAUBLE_GEO} material={RED_MAT} position={[-0.32, 1.4, -0.32]} raycast={NOOP_RAYCAST} />
      <mesh geometry={TREE_BAUBLE_GEO} material={BAUBLE_GOLD_MAT} position={[0.18, 1.84, 0.28]} raycast={NOOP_RAYCAST} />
    </group>
  )
}

export default function HeldSecretModel({
  itemId,
  scale = 1,
  isShowingOff = false,
}: HeldSecretModelProps) {
  const animRef = useRef<THREE.Group>(null)
  const safeScale = Math.min(1.8, Math.max(0.25, Number.isFinite(scale) ? scale : 1))

  useFrame((state) => {
    const g = animRef.current
    if (!g) return
    const t = state.clock.elapsedTime
    if (isShowingOff) {
      g.rotation.z = Math.sin(t * 8.5) * 0.12
      g.rotation.y = Math.sin(t * 4.6) * 0.22
    } else {
      g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, 0, 0.15)
      g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, 0, 0.15)
    }
  })

  if (itemId === 'secret_giant_fish') {
    return (
      <group
        position={isShowingOff ? [0, 0.22, 0] : [0, 0.04, 0.12]}
        scale={1.42 * safeScale}
      >
        <HeldFishModel fishId="naga_fish" isShowingOff={isShowingOff} />
      </group>
    )
  }

  let basePos: [number, number, number] = [0, 0.92, 0.56]
  let showPos: [number, number, number] = [0, 2.34, 0.22]
  let baseScale = 0.28

  if (itemId === 'secret_elephant') {
    basePos = [0, 0.86, 0.58]
    showPos = [0, 2.28, 0.22]
    baseScale = 0.28
  } else if (itemId === 'secret_baby_elephant') {
    basePos = [0, 0.9, 0.55]
    showPos = [0, 2.32, 0.22]
    baseScale = 0.22
  } else if (itemId === 'secret_snowman') {
    basePos = [0, 0.84, 0.56]
    showPos = [0, 2.26, 0.22]
    baseScale = 0.44
  } else if (itemId === 'secret_xmas_tree') {
    basePos = [0, 0.82, 0.58]
    showPos = [0, 2.22, 0.22]
    baseScale = 0.3
  } else if (itemId === 'secret_phra_phirun') {
    basePos = [0, 0.78, 0.56]
    showPos = [0, 2.18, 0.22]
    baseScale = 0.34
  } else {
    // Unknown secret_* id: safely render nothing (backward-compatible)
    return null
  }

  return (
    <group position={isShowingOff ? showPos : basePos}>
      <group ref={animRef} scale={baseScale * safeScale}>
        {itemId === 'secret_elephant' && <HeldElephantVisual isBaby={false} />}
        {itemId === 'secret_baby_elephant' && <HeldElephantVisual isBaby />}
        {itemId === 'secret_snowman' && <HeldSnowmanVisual />}
        {itemId === 'secret_xmas_tree' && <HeldXmasTreeVisual />}
        {itemId === 'secret_phra_phirun' && <HeldPhraPhirunVisual />}
      </group>
    </group>
  )
}
