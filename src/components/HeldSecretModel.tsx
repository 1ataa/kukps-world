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

// Doraemon shared low-poly geometries & materials (bright blue, white face/belly/hands/feet, red collar/nose/tail, yellow bell, 6 whiskers)
const DORA_HEAD_GEO = new THREE.SphereGeometry(0.56, 12, 10)
const DORA_FACE_GEO = new THREE.SphereGeometry(0.49, 12, 10)
const DORA_BODY_GEO = new THREE.SphereGeometry(0.48, 12, 10)
const DORA_BELLY_GEO = new THREE.SphereGeometry(0.39, 10, 8)
const DORA_POCKET_GEO = new THREE.CylinderGeometry(0.24, 0.24, 0.04, 10, 1, false, 0, Math.PI)
const DORA_COLLAR_GEO = new THREE.TorusGeometry(0.34, 0.055, 6, 14)
const DORA_BELL_GEO = new THREE.SphereGeometry(0.105, 8, 8)
const DORA_BELL_BAND_GEO = new THREE.TorusGeometry(0.102, 0.016, 5, 10)
const DORA_EYE_WHITE_GEO = new THREE.SphereGeometry(0.135, 8, 8)
const DORA_PUPIL_GEO = new THREE.SphereGeometry(0.052, 6, 6)
const DORA_SHINE_GEO = new THREE.SphereGeometry(0.022, 5, 5)
const DORA_NOSE_GEO = new THREE.SphereGeometry(0.088, 8, 8)
const DORA_WHISKER_GEO = new THREE.BoxGeometry(0.3, 0.018, 0.018)
const DORA_MOUTH_LINE_GEO = new THREE.BoxGeometry(0.02, 0.22, 0.02)
const DORA_MOUTH_SMILE_GEO = new THREE.BoxGeometry(0.28, 0.06, 0.04)
const DORA_ARM_GEO = new THREE.CylinderGeometry(0.11, 0.12, 0.38, 7)
const DORA_PAW_GEO = new THREE.SphereGeometry(0.135, 8, 8)
const DORA_FOOT_GEO = new THREE.SphereGeometry(0.17, 8, 8)
const DORA_TAIL_GEO = new THREE.SphereGeometry(0.085, 7, 7)

const DORA_BLUE_MAT = new THREE.MeshStandardMaterial({ color: '#0096dc', roughness: 0.62, flatShading: true })
const DORA_WHITE_MAT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72, flatShading: true })
const DORA_POCKET_MAT = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.75, flatShading: true })
const DORA_RED_MAT = new THREE.MeshStandardMaterial({ color: '#e11d48', roughness: 0.5, flatShading: true })
const DORA_BELL_MAT = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.35, metalness: 0.45, flatShading: true })
const DORA_DARK_MAT = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.4 })

// Chiikawa shared low-poly geometries & materials (snow-white chibi mochi body, round ears, pink blush, pink bear pochette)
const CHII_HEAD_GEO = new THREE.SphereGeometry(0.54, 12, 10)
const CHII_BODY_GEO = new THREE.SphereGeometry(0.45, 12, 10)
const CHII_EAR_GEO = new THREE.SphereGeometry(0.145, 8, 8)
const CHII_ARM_GEO = new THREE.SphereGeometry(0.12, 7, 7)
const CHII_FOOT_GEO = new THREE.SphereGeometry(0.13, 7, 7)
const CHII_TAIL_GEO = new THREE.SphereGeometry(0.11, 7, 7)
const CHII_EYE_GEO = new THREE.SphereGeometry(0.056, 7, 7)
const CHII_SHINE_GEO = new THREE.SphereGeometry(0.02, 5, 5)
const CHII_CHEEK_GEO = new THREE.SphereGeometry(0.085, 7, 7)
const CHII_MUZZLE_GEO = new THREE.BoxGeometry(0.075, 0.022, 0.025)
const CHII_BAG_GEO = new THREE.SphereGeometry(0.155, 8, 8)
const CHII_BAG_EAR_GEO = new THREE.SphereGeometry(0.052, 6, 6)
const CHII_STRAP_GEO = new THREE.TorusGeometry(0.42, 0.024, 5, 16)

const CHII_WHITE_MAT = new THREE.MeshStandardMaterial({ color: '#fffdf9', roughness: 0.85, flatShading: true })
const CHII_EYE_MAT = new THREE.MeshStandardMaterial({ color: '#261a16', roughness: 0.35 })
const CHII_BLUSH_MAT = new THREE.MeshStandardMaterial({ color: '#fda4af', roughness: 0.88 })
const CHII_BAG_MAT = new THREE.MeshStandardMaterial({ color: '#f9a8d4', roughness: 0.78, flatShading: true })
const CHII_BAG_ACCENT_MAT = new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.72 })

function HeldDoraemonVisual() {
  return (
    <group>
      {/* White oval feet */}
      <mesh geometry={DORA_FOOT_GEO} material={DORA_WHITE_MAT} position={[-0.22, 0.12, 0.05]} scale={[0.95, 0.65, 1.3]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={DORA_FOOT_GEO} material={DORA_WHITE_MAT} position={[0.22, 0.12, 0.05]} scale={[0.95, 0.65, 1.3]} raycast={NOOP_RAYCAST} castShadow />

      {/* Plump blue body + white belly + 4D pocket */}
      <mesh geometry={DORA_BODY_GEO} material={DORA_BLUE_MAT} position={[0, 0.54, 0]} scale={[1.02, 1.04, 0.96]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={DORA_BELLY_GEO} material={DORA_WHITE_MAT} position={[0, 0.52, 0.14]} scale={[0.96, 0.94, 0.88]} raycast={NOOP_RAYCAST} />
      <mesh geometry={DORA_POCKET_GEO} material={DORA_POCKET_MAT} position={[0, 0.45, 0.48]} rotation={[Math.PI / 2, 0, Math.PI]} raycast={NOOP_RAYCAST} />

      {/* Red spherical tail */}
      <mesh geometry={DORA_TAIL_GEO} material={DORA_RED_MAT} position={[0, 0.36, -0.49]} raycast={NOOP_RAYCAST} />

      {/* Stubby blue arms + white sphere hands */}
      <group position={[-0.48, 0.68, 0.04]} rotation={[0.15, 0, 0.75]}>
        <mesh geometry={DORA_ARM_GEO} material={DORA_BLUE_MAT} raycast={NOOP_RAYCAST} castShadow />
        <mesh geometry={DORA_PAW_GEO} material={DORA_WHITE_MAT} position={[0, -0.22, 0]} raycast={NOOP_RAYCAST} />
      </group>
      <group position={[0.48, 0.68, 0.04]} rotation={[0.15, 0, -0.75]}>
        <mesh geometry={DORA_ARM_GEO} material={DORA_BLUE_MAT} raycast={NOOP_RAYCAST} castShadow />
        <mesh geometry={DORA_PAW_GEO} material={DORA_WHITE_MAT} position={[0, -0.22, 0]} raycast={NOOP_RAYCAST} />
      </group>

      {/* Red collar + yellow bell */}
      <mesh geometry={DORA_COLLAR_GEO} material={DORA_RED_MAT} position={[0, 0.93, 0.02]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST} />
      <mesh geometry={DORA_BELL_GEO} material={DORA_BELL_MAT} position={[0, 0.88, 0.39]} raycast={NOOP_RAYCAST} />
      <mesh geometry={DORA_BELL_BAND_GEO} material={DORA_DARK_MAT} position={[0, 0.88, 0.39]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST} />

      {/* Round blue head + white face patch */}
      <group position={[0, 1.38, 0]}>
        <mesh geometry={DORA_HEAD_GEO} material={DORA_BLUE_MAT} scale={[1.05, 1.0, 1.0]} raycast={NOOP_RAYCAST} castShadow />
        <mesh geometry={DORA_FACE_GEO} material={DORA_WHITE_MAT} position={[0, -0.05, 0.12]} scale={[1.02, 0.94, 0.92]} raycast={NOOP_RAYCAST} />

        {/* Big oval eyes */}
        <mesh geometry={DORA_EYE_WHITE_GEO} material={DORA_WHITE_MAT} position={[-0.12, 0.19, 0.48]} scale={[0.88, 1.18, 0.65]} raycast={NOOP_RAYCAST} />
        <mesh geometry={DORA_EYE_WHITE_GEO} material={DORA_WHITE_MAT} position={[0.12, 0.19, 0.48]} scale={[0.88, 1.18, 0.65]} raycast={NOOP_RAYCAST} />
        <mesh geometry={DORA_PUPIL_GEO} material={DORA_DARK_MAT} position={[-0.08, 0.19, 0.56]} raycast={NOOP_RAYCAST} />
        <mesh geometry={DORA_PUPIL_GEO} material={DORA_DARK_MAT} position={[0.08, 0.19, 0.56]} raycast={NOOP_RAYCAST} />
        <mesh geometry={DORA_SHINE_GEO} material={DORA_WHITE_MAT} position={[-0.06, 0.21, 0.6]} raycast={NOOP_RAYCAST} />
        <mesh geometry={DORA_SHINE_GEO} material={DORA_WHITE_MAT} position={[0.1, 0.21, 0.6]} raycast={NOOP_RAYCAST} />

        {/* Red nose + mouth line + happy smile */}
        <mesh geometry={DORA_NOSE_GEO} material={DORA_RED_MAT} position={[0, 0.04, 0.58]} raycast={NOOP_RAYCAST} />
        <mesh geometry={DORA_MOUTH_LINE_GEO} material={DORA_DARK_MAT} position={[0, -0.09, 0.56]} raycast={NOOP_RAYCAST} />
        <mesh geometry={DORA_MOUTH_SMILE_GEO} material={DORA_RED_MAT} position={[0, -0.2, 0.54]} raycast={NOOP_RAYCAST} />

        {/* 6 black whiskers (3 per side) */}
        <mesh geometry={DORA_WHISKER_GEO} material={DORA_DARK_MAT} position={[-0.31, 0.02, 0.5]} rotation={[0, 0.25, -0.18]} raycast={NOOP_RAYCAST} />
        <mesh geometry={DORA_WHISKER_GEO} material={DORA_DARK_MAT} position={[-0.32, -0.06, 0.5]} rotation={[0, 0.25, 0]} raycast={NOOP_RAYCAST} />
        <mesh geometry={DORA_WHISKER_GEO} material={DORA_DARK_MAT} position={[-0.31, -0.14, 0.5]} rotation={[0, 0.25, 0.18]} raycast={NOOP_RAYCAST} />
        <mesh geometry={DORA_WHISKER_GEO} material={DORA_DARK_MAT} position={[0.31, 0.02, 0.5]} rotation={[0, -0.25, 0.18]} raycast={NOOP_RAYCAST} />
        <mesh geometry={DORA_WHISKER_GEO} material={DORA_DARK_MAT} position={[0.32, -0.06, 0.5]} rotation={[0, -0.25, 0]} raycast={NOOP_RAYCAST} />
        <mesh geometry={DORA_WHISKER_GEO} material={DORA_DARK_MAT} position={[0.31, -0.14, 0.5]} rotation={[0, -0.25, -0.18]} raycast={NOOP_RAYCAST} />
      </group>
    </group>
  )
}

function HeldChiikawaVisual() {
  return (
    <group>
      {/* Short stubby feet */}
      <mesh geometry={CHII_FOOT_GEO} material={CHII_WHITE_MAT} position={[-0.17, 0.12, 0.02]} scale={[0.9, 1.0, 1.15]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={CHII_FOOT_GEO} material={CHII_WHITE_MAT} position={[0.17, 0.12, 0.02]} scale={[0.9, 1.0, 1.15]} raycast={NOOP_RAYCAST} castShadow />

      {/* Plump mochi lower body + tiny round tail */}
      <mesh geometry={CHII_BODY_GEO} material={CHII_WHITE_MAT} position={[0, 0.52, 0]} scale={[1.04, 1.02, 0.96]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={CHII_TAIL_GEO} material={CHII_WHITE_MAT} position={[0, 0.36, -0.44]} raycast={NOOP_RAYCAST} />

      {/* Stubby little arms */}
      <mesh geometry={CHII_ARM_GEO} material={CHII_WHITE_MAT} position={[-0.45, 0.56, 0.06]} scale={[1.1, 0.85, 0.9]} raycast={NOOP_RAYCAST} castShadow />
      <mesh geometry={CHII_ARM_GEO} material={CHII_WHITE_MAT} position={[0.45, 0.56, 0.06]} scale={[1.1, 0.85, 0.9]} raycast={NOOP_RAYCAST} castShadow />

      {/* Iconic pink bear pochette + diagonal strap */}
      <mesh geometry={CHII_STRAP_GEO} material={CHII_BAG_ACCENT_MAT} position={[0, 0.56, 0.02]} rotation={[0.15, 0.35, 0.65]} raycast={NOOP_RAYCAST} />
      <group position={[0.31, 0.42, 0.34]} rotation={[0, 0.45, -0.1]}>
        <mesh geometry={CHII_BAG_GEO} material={CHII_BAG_MAT} scale={[1.05, 0.95, 0.62]} raycast={NOOP_RAYCAST} castShadow />
        <mesh geometry={CHII_BAG_EAR_GEO} material={CHII_BAG_MAT} position={[-0.1, 0.13, 0]} raycast={NOOP_RAYCAST} />
        <mesh geometry={CHII_BAG_EAR_GEO} material={CHII_BAG_MAT} position={[0.1, 0.13, 0]} raycast={NOOP_RAYCAST} />
        <mesh geometry={CHII_SHINE_GEO} material={CHII_WHITE_MAT} position={[0, -0.01, 0.095]} scale={[2.2, 1.5, 0.8]} raycast={NOOP_RAYCAST} />
      </group>

      {/* Big round chibi head + two small round ears */}
      <group position={[0, 1.06, 0]}>
        <mesh geometry={CHII_HEAD_GEO} material={CHII_WHITE_MAT} scale={[1.08, 0.95, 0.98]} raycast={NOOP_RAYCAST} castShadow />
        <mesh geometry={CHII_EAR_GEO} material={CHII_WHITE_MAT} position={[-0.36, 0.42, -0.02]} scale={[1.0, 1.05, 0.78]} raycast={NOOP_RAYCAST} castShadow />
        <mesh geometry={CHII_EAR_GEO} material={CHII_WHITE_MAT} position={[0.36, 0.42, -0.02]} scale={[1.0, 1.05, 0.78]} raycast={NOOP_RAYCAST} castShadow />

        {/* Beady dark eyes + tiny white sparkle */}
        <mesh geometry={CHII_EYE_GEO} material={CHII_EYE_MAT} position={[-0.19, 0.06, 0.49]} raycast={NOOP_RAYCAST} />
        <mesh geometry={CHII_EYE_GEO} material={CHII_EYE_MAT} position={[0.19, 0.06, 0.49]} raycast={NOOP_RAYCAST} />
        <mesh geometry={CHII_SHINE_GEO} material={CHII_WHITE_MAT} position={[-0.17, 0.085, 0.535]} raycast={NOOP_RAYCAST} />
        <mesh geometry={CHII_SHINE_GEO} material={CHII_WHITE_MAT} position={[0.21, 0.085, 0.535]} raycast={NOOP_RAYCAST} />

        {/* Pastel pink oval blush cheeks */}
        <mesh geometry={CHII_CHEEK_GEO} material={CHII_BLUSH_MAT} position={[-0.31, -0.06, 0.44]} scale={[1.2, 0.78, 0.45]} raycast={NOOP_RAYCAST} />
        <mesh geometry={CHII_CHEEK_GEO} material={CHII_BLUSH_MAT} position={[0.31, -0.06, 0.44]} scale={[1.2, 0.78, 0.45]} raycast={NOOP_RAYCAST} />

        {/* Cute small 'w' mouth */}
        <mesh geometry={CHII_MUZZLE_GEO} material={CHII_EYE_MAT} position={[-0.036, -0.04, 0.515]} rotation={[0, 0, -0.32]} raycast={NOOP_RAYCAST} />
        <mesh geometry={CHII_MUZZLE_GEO} material={CHII_EYE_MAT} position={[0.036, -0.04, 0.515]} rotation={[0, 0, 0.32]} raycast={NOOP_RAYCAST} />
      </group>
    </group>
  )
}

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
  } else if (itemId === 'secret_doraemon') {
    basePos = [0, 0.84, 0.58]
    showPos = [0, 2.24, 0.22]
    baseScale = 0.44
  } else if (itemId === 'secret_chiikawa') {
    basePos = [0, 0.86, 0.58]
    showPos = [0, 2.26, 0.22]
    baseScale = 0.46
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
        {itemId === 'secret_doraemon' && <HeldDoraemonVisual />}
        {itemId === 'secret_chiikawa' && <HeldChiikawaVisual />}
      </group>
    </group>
  )
}
