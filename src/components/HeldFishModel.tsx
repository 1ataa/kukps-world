import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getFishDef } from '../hooks/useGameEconomy'

interface FishVisualSpec {
  bodyColor: string
  bellyColor: string
  finColor: string
  accentColor?: string
  emissive?: string
  emissiveIntensity?: number
  // [length along X, height along Y, thickness along Z]
  bodyScale: [number, number, number]
  tailScale: number
  dorsalScale: [number, number, number]
  whiskers?: boolean
  crest?: boolean
  spots?: boolean
  stripes?: boolean
}

// Visual specs for all 11 fish species in FISH_TABLE
const FISH_SPECS: Record<string, FishVisualSpec> = {
  // Common (small-medium)
  tilapia: {
    bodyColor: '#64748b',
    bellyColor: '#cbd5e1',
    finColor: '#475569',
    accentColor: '#334155',
    bodyScale: [0.36, 0.2, 0.12],
    tailScale: 0.16,
    dorsalScale: [0.28, 0.09, 0.03],
    stripes: true,
  },
  silver_barb: {
    bodyColor: '#e2e8f0',
    bellyColor: '#ffffff',
    finColor: '#fb7185',
    bodyScale: [0.34, 0.22, 0.1],
    tailScale: 0.17,
    dorsalScale: [0.2, 0.11, 0.025],
  },
  catfish: {
    bodyColor: '#4b5563',
    bellyColor: '#9ca3af',
    finColor: '#374151',
    bodyScale: [0.46, 0.15, 0.15],
    tailScale: 0.15,
    dorsalScale: [0.38, 0.06, 0.025],
    whiskers: true,
  },

  // Uncommon (small-medium)
  goldfish: {
    bodyColor: '#fb923c',
    bellyColor: '#fde047',
    finColor: '#fff7ed',
    bodyScale: [0.28, 0.19, 0.15],
    tailScale: 0.21,
    dorsalScale: [0.18, 0.12, 0.025],
  },
  snakehead: {
    bodyColor: '#5c6b4d',
    bellyColor: '#d6d3c4',
    finColor: '#3f4d36',
    accentColor: '#2c3626',
    bodyScale: [0.5, 0.15, 0.14],
    tailScale: 0.15,
    dorsalScale: [0.42, 0.07, 0.025],
    spots: true,
  },
  featherback: {
    bodyColor: '#94a3b8',
    bellyColor: '#f1f5f9',
    finColor: '#64748b',
    accentColor: '#1e293b',
    bodyScale: [0.48, 0.22, 0.09],
    tailScale: 0.14,
    dorsalScale: [0.14, 0.12, 0.025],
    spots: true,
  },

  // Rare (large & vivid)
  striped_catfish: {
    bodyColor: '#475569',
    bellyColor: '#f8fafc',
    finColor: '#334155',
    bodyScale: [0.64, 0.22, 0.19],
    tailScale: 0.24,
    dorsalScale: [0.22, 0.15, 0.03],
    whiskers: true,
  },
  koi: {
    bodyColor: '#fffcf7',
    bellyColor: '#ffffff',
    finColor: '#f97316',
    accentColor: '#dc2626',
    bodyScale: [0.6, 0.24, 0.21],
    tailScale: 0.24,
    dorsalScale: [0.3, 0.13, 0.03],
    spots: true,
    whiskers: true,
  },
  giant_gourami: {
    bodyColor: '#78716c',
    bellyColor: '#e7e5e4',
    finColor: '#f59e0b',
    accentColor: '#d6d3d1',
    bodyScale: [0.5, 0.3, 0.14],
    tailScale: 0.18,
    dorsalScale: [0.32, 0.12, 0.03],
  },

  // Legendary (huge & iconic!)
  mekong_giant: {
    bodyColor: '#334155',
    bellyColor: '#e2e8f0',
    finColor: '#1e293b',
    accentColor: '#94a3b8',
    emissive: '#38bdf8',
    emissiveIntensity: 0.18,
    bodyScale: [0.86, 0.32, 0.28],
    tailScale: 0.34,
    dorsalScale: [0.28, 0.2, 0.04],
    whiskers: true,
  },
  naga_fish: {
    bodyColor: '#059669',
    bellyColor: '#fde047',
    finColor: '#dc2626',
    accentColor: '#facc15',
    emissive: '#fbbf24',
    emissiveIntensity: 0.35,
    bodyScale: [0.92, 0.24, 0.22],
    tailScale: 0.36,
    dorsalScale: [0.72, 0.18, 0.035],
    whiskers: true,
    crest: true,
    stripes: true,
  },
}

// Module-level shared geometries for smooth mobile/iPad Safari FPS
const BODY_GEO = new THREE.DodecahedronGeometry(1, 1)
const TAIL_GEO = new THREE.ConeGeometry(1, 1.5, 4)
const FIN_GEO = new THREE.BoxGeometry(1, 1, 1)
const EYE_GEO = new THREE.SphereGeometry(0.032, 6, 6)
const WHISKER_GEO = new THREE.CylinderGeometry(0.008, 0.005, 0.28, 4)
const SPARKLE_GEO = new THREE.OctahedronGeometry(0.065, 0)
const EYE_MAT = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.3 })

interface HeldFishModelProps {
  fishId: string
  isShowingOff?: boolean
}

export default function HeldFishModel({ fishId, isShowingOff = false }: HeldFishModelProps) {
  const fishGroupRef = useRef<THREE.Group>(null)
  const sparkleGroupRef = useRef<THREE.Group>(null)

  const spec = FISH_SPECS[fishId] ?? FISH_SPECS.tilapia
  const def = getFishDef(fishId)
  const isRareOrLegendary = def?.rarity === 'rare' || def?.rarity === 'legendary'
  const sparkleColor = def?.rarity === 'legendary' ? '#fde047' : '#38bdf8'

  const mats = useMemo(() => {
    return {
      body: new THREE.MeshStandardMaterial({
        color: spec.bodyColor,
        emissive: spec.emissive ?? '#000000',
        emissiveIntensity: spec.emissiveIntensity ?? 0,
        roughness: 0.62,
        flatShading: true,
      }),
      belly: new THREE.MeshStandardMaterial({
        color: spec.bellyColor,
        roughness: 0.72,
        flatShading: true,
      }),
      fin: new THREE.MeshStandardMaterial({
        color: spec.finColor,
        emissive: spec.crest ? '#ef4444' : '#000000',
        emissiveIntensity: spec.crest ? 0.35 : 0,
        roughness: 0.65,
        flatShading: true,
      }),
      accent: new THREE.MeshStandardMaterial({
        color: spec.accentColor ?? spec.finColor,
        roughness: 0.65,
        flatShading: true,
      }),
      sparkle: new THREE.MeshBasicMaterial({
        color: sparkleColor,
        transparent: true,
        opacity: 0.9,
      }),
    }
  }, [spec, sparkleColor])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (fishGroupRef.current) {
      if (isShowingOff) {
        fishGroupRef.current.rotation.z = Math.sin(t * 9.5) * 0.14
        fishGroupRef.current.rotation.y = Math.sin(t * 5.2) * 0.18
      } else {
        fishGroupRef.current.rotation.z = THREE.MathUtils.lerp(fishGroupRef.current.rotation.z, 0, 0.15)
        fishGroupRef.current.rotation.y = THREE.MathUtils.lerp(fishGroupRef.current.rotation.y, 0, 0.15)
      }
    }
    if (sparkleGroupRef.current && isShowingOff) {
      sparkleGroupRef.current.rotation.y = t * 2.4
      sparkleGroupRef.current.rotation.z = Math.sin(t * 3.1) * 0.25
    }
  })

  const [bx, by, bz] = spec.bodyScale
  const headX = bx * 0.72
  const tailX = -bx * 0.95

  return (
    <group position={isShowingOff ? [0, 2.38, 0.2] : [0, 1.0, 0.54]}>
      <group ref={fishGroupRef}>
        {/* Main low-poly fish body */}
        <mesh geometry={BODY_GEO} material={mats.body} scale={[bx, by, bz]} castShadow />

        {/* Lighter belly strip */}
        <mesh
          geometry={BODY_GEO}
          material={mats.belly}
          position={[0, -by * 0.34, 0]}
          scale={[bx * 0.86, by * 0.52, bz * 0.82]}
        />

        {/* Tail fin */}
        <mesh
          geometry={TAIL_GEO}
          material={mats.fin}
          position={[tailX - spec.tailScale * 0.35, 0, 0]}
          rotation={[0, 0, -Math.PI / 2]}
          scale={[spec.tailScale, spec.tailScale * 1.1, spec.tailScale * 0.3]}
          castShadow
        />

        {/* Dorsal fin */}
        <mesh
          geometry={FIN_GEO}
          material={mats.fin}
          position={[-bx * 0.05, by * 0.95, 0]}
          rotation={[0, 0, 0.18]}
          scale={spec.dorsalScale}
          castShadow
        />

        {/* Side pectoral fins */}
        <mesh
          geometry={FIN_GEO}
          material={mats.fin}
          position={[bx * 0.15, -by * 0.25, bz * 0.95]}
          rotation={[0.45, 0.25, -0.3]}
          scale={[bx * 0.32, by * 0.28, 0.025]}
        />
        <mesh
          geometry={FIN_GEO}
          material={mats.fin}
          position={[bx * 0.15, -by * 0.25, -bz * 0.95]}
          rotation={[-0.45, -0.25, -0.3]}
          scale={[bx * 0.32, by * 0.28, 0.025]}
        />

        {/* Eyes (both sides) */}
        <mesh geometry={EYE_GEO} material={EYE_MAT} position={[headX, by * 0.25, bz * 0.72]} />
        <mesh geometry={EYE_GEO} material={EYE_MAT} position={[headX, by * 0.25, -bz * 0.72]} />

        {/* Stripes (Tilapia / Naga) */}
        {spec.stripes &&
          [-0.35, 0, 0.35].map((ox, i) => (
            <mesh
              key={i}
              geometry={FIN_GEO}
              material={mats.accent}
              position={[ox * bx, 0.02, 0]}
              scale={[bx * 0.12, by * 1.55, bz * 1.9]}
            />
          ))}

        {/* Spots (Koi / Snakehead / Featherback) */}
        {spec.spots &&
          [
            [0.25, 0.3],
            [-0.2, 0.25],
            [-0.48, -0.05],
          ].map(([ox, oy], i) => (
            <mesh
              key={i}
              geometry={BODY_GEO}
              material={mats.accent}
              position={[ox * bx, oy * by, 0]}
              scale={[bx * 0.2, by * 0.32, bz * 1.04]}
            />
          ))}

        {/* Whiskers / Barbels (Catfish / Koi / Mekong Giant / Naga) */}
        {spec.whiskers && (
          <>
            <mesh
              geometry={WHISKER_GEO}
              material={mats.accent}
              position={[bx * 0.96, -by * 0.15, bz * 0.48]}
              rotation={[0.5, 0, -0.9]}
            />
            <mesh
              geometry={WHISKER_GEO}
              material={mats.accent}
              position={[bx * 0.96, -by * 0.15, -bz * 0.48]}
              rotation={[-0.5, 0, -0.9]}
            />
          </>
        )}

        {/* Royal Naga Crest (ปลาพญานาค) */}
        {spec.crest && (
          <mesh
            geometry={TAIL_GEO}
            material={mats.accent}
            position={[bx * 0.65, by * 1.15, 0]}
            rotation={[0, 0, -0.35]}
            scale={[0.14, 0.26, 0.08]}
          />
        )}
      </group>

      {/* Lightweight sparkle ring when showing off Rare or Legendary fish (zero pointLight) */}
      {isShowingOff && isRareOrLegendary && (
        <group ref={sparkleGroupRef}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const ang = (i / 6) * Math.PI * 2
            const r = Math.max(0.55, bx * 0.95)
            return (
              <mesh
                key={i}
                geometry={SPARKLE_GEO}
                material={mats.sparkle}
                position={[Math.cos(ang) * r, Math.sin(ang * 2) * 0.24, Math.sin(ang) * r * 0.55]}
              />
            )
          })}
        </group>
      )}
    </group>
  )
}
