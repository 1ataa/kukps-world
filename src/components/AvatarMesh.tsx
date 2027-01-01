import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { DEFAULT_AVATAR, isSecretItemId, type AvatarConfig } from '../hooks/usePlayerSync'
import { DEFAULT_ROD_COLOR, isFishItemId, sanitizeRodColor } from '../hooks/useGameEconomy'
import HeldFishModel from './HeldFishModel'
import HeldSecretModel from './HeldSecretModel'

// Shared low-poly geometry & materials for cute pastel floating hearts (no pointLight)
const HEART_GEO = new THREE.OctahedronGeometry(0.08, 0)
const HEART_MAT_PINK = new THREE.MeshBasicMaterial({ color: '#f9a8d4', transparent: true, opacity: 0.85 })
const HEART_MAT_ROSE = new THREE.MeshBasicMaterial({ color: '#fda4af', transparent: true, opacity: 0.85 })
const HEART_MAT_LAV = new THREE.MeshBasicMaterial({ color: '#f0abfc', transparent: true, opacity: 0.82 })
// Shared fishing rod shaft geometry reused across all avatars
const ROD_SHAFT_GEO = new THREE.CylinderGeometry(0.012, 0.028, 1.48, 5)

function PastelFloatingHearts({
  anchor = [0, 1.45, 0.35] as [number, number, number],
}: {
  anchor?: [number, number, number]
}) {
  const h0 = useRef<THREE.Mesh>(null)
  const h1 = useRef<THREE.Mesh>(null)
  const h2 = useRef<THREE.Mesh>(null)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const refs = [h0.current, h1.current, h2.current]
    for (let i = 0; i < refs.length; i++) {
      const m = refs[i]
      if (!m) continue
      const phase = (t * 0.72 + i * 0.33) % 1
      const y = phase * 0.72
      const x = Math.sin(t * 2.6 + i * 2.1) * 0.14 + (i - 1) * 0.12
      const scale = Math.sin(phase * Math.PI) * (0.7 + i * 0.12)
      m.position.set(x, y, 0)
      m.rotation.y = t * 2.2 + i
      m.scale.set(scale * 1.1, scale * 0.95, scale * 0.6)
    }
  })

  return (
    <group position={anchor}>
      <mesh ref={h0} geometry={HEART_GEO} material={HEART_MAT_PINK} />
      <mesh ref={h1} geometry={HEART_GEO} material={HEART_MAT_ROSE} />
      <mesh ref={h2} geometry={HEART_GEO} material={HEART_MAT_LAV} />
    </group>
  )
}

interface AvatarMeshProps {
  avatar: AvatarConfig
  bodyBounceRef: RefObject<THREE.Group | null>
  leftLegRef: RefObject<THREE.Group | null>
  rightLegRef: RefObject<THREE.Group | null>
  leftArmRef: RefObject<THREE.Group | null>
  rightArmRef: RefObject<THREE.Group | null>
  isHoldingRod?: boolean
  isFishing?: boolean
  rodColor?: string
  heldItemId?: string | null
  heldItemScale?: number
  isShowingOff?: boolean
  showHearts?: boolean
  heartAnchor?: [number, number, number]
}

function HeldGiftMesh({ itemId }: { itemId: string }) {
  if (itemId === 'red_rose') {
    return (
      <group position={[0.02, -0.5, 0.14]} rotation={[0.55, 0, -0.06]}>
        <mesh position={[0, 0.18, 0]} castShadow>
          <cylinderGeometry args={[0.018, 0.02, 0.44, 5]} />
          <meshStandardMaterial color="#15803d" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0.06, 0.2, 0]} rotation={[0, 0, -0.6]}>
          <boxGeometry args={[0.1, 0.04, 0.06]} />
          <meshStandardMaterial color="#22c55e" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, 0.44, 0]} castShadow>
          <dodecahedronGeometry args={[0.11, 0]} />
          <meshStandardMaterial color="#dc2626" roughness={0.55} flatShading />
        </mesh>
      </group>
    )
  }

  if (itemId === 'sunflower') {
    return (
      <group position={[0.02, -0.5, 0.14]} rotation={[0.55, 0, -0.06]}>
        <mesh position={[0, 0.2, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.022, 0.48, 5]} />
          <meshStandardMaterial color="#15803d" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, 0.46, 0.02]} rotation={[0.3, 0, 0]} castShadow>
          <cylinderGeometry args={[0.15, 0.15, 0.04, 8]} />
          <meshStandardMaterial color="#facc15" roughness={0.6} flatShading />
        </mesh>
        <mesh position={[0, 0.47, 0.04]} rotation={[0.3, 0, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 0.05, 7]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.9} flatShading />
        </mesh>
      </group>
    )
  }

  if (itemId === 'flower_bouquet') {
    return (
      <group position={[0.02, -0.5, 0.15]} rotation={[0.5, 0, -0.08]}>
        <mesh position={[0, 0.14, 0]} castShadow>
          <coneGeometry args={[0.17, 0.36, 6]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.88} flatShading />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <torusGeometry args={[0.09, 0.02, 5, 10]} />
          <meshStandardMaterial color="#ec4899" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.36, 0]} castShadow>
          <dodecahedronGeometry args={[0.1, 0]} />
          <meshStandardMaterial color="#ef4444" roughness={0.65} flatShading />
        </mesh>
        <mesh position={[-0.1, 0.33, 0.05]} castShadow>
          <dodecahedronGeometry args={[0.09, 0]} />
          <meshStandardMaterial color="#f472b6" roughness={0.65} flatShading />
        </mesh>
        <mesh position={[0.1, 0.33, 0.04]} castShadow>
          <dodecahedronGeometry args={[0.09, 0]} />
          <meshStandardMaterial color="#facc15" roughness={0.65} flatShading />
        </mesh>
        <mesh position={[0, 0.32, -0.09]} castShadow>
          <dodecahedronGeometry args={[0.085, 0]} />
          <meshStandardMaterial color="#a78bfa" roughness={0.65} flatShading />
        </mesh>
      </group>
    )
  }

  // Teddy bear (brown or pink)
  const isPink = itemId === 'teddy_pink'
  const fur = isPink ? '#f9a8d4' : '#a16236'
  const belly = isPink ? '#fff5f7' : '#e5c199'
  const bow = isPink ? '#db2777' : '#dc2626'
  return (
    <group position={[0.02, -0.48, 0.18]} rotation={[0.35, 0, -0.06]}>
      {/* Body */}
      <mesh position={[0, 0.14, 0]} castShadow>
        <dodecahedronGeometry args={[0.15, 0]} />
        <meshStandardMaterial color={fur} roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 0.13, 0.11]}>
        <sphereGeometry args={[0.08, 6, 6]} />
        <meshStandardMaterial color={belly} roughness={0.9} />
      </mesh>
      {/* Bow tie */}
      <mesh position={[0, 0.25, 0.1]}>
        <boxGeometry args={[0.1, 0.045, 0.04]} />
        <meshStandardMaterial color={bow} roughness={0.6} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 0.33, 0]} castShadow>
        <dodecahedronGeometry args={[0.125, 0]} />
        <meshStandardMaterial color={fur} roughness={0.9} flatShading />
      </mesh>
      {/* Ears */}
      <mesh position={[-0.09, 0.43, 0]}>
        <sphereGeometry args={[0.048, 6, 6]} />
        <meshStandardMaterial color={fur} roughness={0.9} />
      </mesh>
      <mesh position={[0.09, 0.43, 0]}>
        <sphereGeometry args={[0.048, 6, 6]} />
        <meshStandardMaterial color={fur} roughness={0.9} />
      </mesh>
      {/* Snout */}
      <mesh position={[0, 0.3, 0.11]}>
        <sphereGeometry args={[0.045, 6, 6]} />
        <meshStandardMaterial color={belly} roughness={0.9} />
      </mesh>
    </group>
  )
}

export default function AvatarMesh({
  avatar,
  bodyBounceRef,
  leftLegRef,
  rightLegRef,
  leftArmRef,
  rightArmRef,
  isHoldingRod = false,
  isFishing = false,
  rodColor,
  heldItemId = null,
  heldItemScale,
  isShowingOff = false,
  showHearts = false,
  heartAnchor,
}: AvatarMeshProps) {
  const resolvedRodColor = sanitizeRodColor(rodColor ?? DEFAULT_ROD_COLOR)
  const rodShaftMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: resolvedRodColor,
        roughness: 0.7,
        flatShading: true,
      }),
    [resolvedRodColor],
  )
  useEffect(() => {
    return () => {
      rodShaftMat.dispose()
    }
  }, [rodShaftMat])
  const isHoldingFish = !isHoldingRod && isFishItemId(heldItemId)
  const isHoldingSecret = !isHoldingRod && isSecretItemId(heldItemId)
  const isHoldingGift = !isHoldingRod && Boolean(heldItemId) && !isHoldingFish && !isHoldingSecret
  const shirtStyle = avatar.shirtStyle ?? DEFAULT_AVATAR.shirtStyle
  const bottomStyle = avatar.bottomStyle ?? DEFAULT_AVATAR.bottomStyle
  const showTie = avatar.showTie ?? DEFAULT_AVATAR.showTie
  const tieColor = avatar.tieColor ?? DEFAULT_AVATAR.tieColor
  const hatColor = avatar.hatColor ?? DEFAULT_AVATAR.hatColor

  const renderLeg = () => {
    if (bottomStyle === 'shorts') {
      return (
        <>
          {/* Shorts upper leg */}
          <mesh position={[0, -0.11, 0]} castShadow>
            <boxGeometry args={[0.27, 0.24, 0.29]} />
            <meshStandardMaterial color={avatar.pants} roughness={0.85} flatShading />
          </mesh>
          {/* Bare lower leg */}
          <mesh position={[0, -0.35, 0]} castShadow>
            <boxGeometry args={[0.23, 0.26, 0.25]} />
            <meshStandardMaterial color={avatar.skin} roughness={0.82} flatShading />
          </mesh>
          <mesh position={[0, -0.54, 0.04]} castShadow>
            <boxGeometry args={[0.27, 0.16, 0.34]} />
            <meshStandardMaterial color={avatar.shoes} roughness={0.82} flatShading />
          </mesh>
        </>
      )
    }

    if (bottomStyle === 'skirt') {
      return (
        <>
          {/* Bare leg under skirt */}
          <mesh position={[0, -0.22, 0]} castShadow>
            <boxGeometry args={[0.22, 0.42, 0.24]} />
            <meshStandardMaterial color={avatar.skin} roughness={0.82} flatShading />
          </mesh>
          {/* Cute white sock */}
          <mesh position={[0, -0.44, 0]} castShadow>
            <boxGeometry args={[0.235, 0.12, 0.255]} />
            <meshStandardMaterial color="#ffffff" roughness={0.85} flatShading />
          </mesh>
          <mesh position={[0, -0.54, 0.04]} castShadow>
            <boxGeometry args={[0.27, 0.16, 0.34]} />
            <meshStandardMaterial color={avatar.shoes} roughness={0.82} flatShading />
          </mesh>
        </>
      )
    }

    // Long pants
    return (
      <>
        <mesh position={[0, -0.24, 0]} castShadow>
          <boxGeometry args={[0.26, 0.48, 0.28]} />
          <meshStandardMaterial color={avatar.pants} roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, -0.54, 0.04]} castShadow>
          <boxGeometry args={[0.27, 0.16, 0.34]} />
          <meshStandardMaterial color={avatar.shoes} roughness={0.82} flatShading />
        </mesh>
      </>
    )
  }

  const renderArm = () => {
    if (shirtStyle === 'tshirt') {
      return (
        <>
          {/* Short sleeve */}
          <mesh position={[0, -0.1, 0]} castShadow>
            <boxGeometry args={[0.23, 0.22, 0.25]} />
            <meshStandardMaterial color={avatar.shirt} roughness={0.85} flatShading />
          </mesh>
          {/* Bare forearm + hand */}
          <mesh position={[0, -0.38, 0]} castShadow>
            <boxGeometry args={[0.19, 0.38, 0.2]} />
            <meshStandardMaterial color={avatar.skin} roughness={0.82} flatShading />
          </mesh>
        </>
      )
    }

    // Uniform / Hoodie long sleeve
    return (
      <>
        <mesh position={[0, -0.24, 0]} castShadow>
          <boxGeometry args={[shirtStyle === 'hoodie' ? 0.24 : 0.22, 0.48, shirtStyle === 'hoodie' ? 0.26 : 0.24]} />
          <meshStandardMaterial color={avatar.shirt} roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, -0.53, 0]} castShadow>
          <boxGeometry args={[0.2, 0.16, 0.21]} />
          <meshStandardMaterial color={avatar.skin} roughness={0.82} flatShading />
        </mesh>
      </>
    )
  }

  return (
    <group ref={bodyBounceRef}>
      {/* Legs + Shoes */}
      <group ref={leftLegRef} position={[-0.2, 0.62, 0]}>
        {renderLeg()}
      </group>
      <group ref={rightLegRef} position={[0.2, 0.62, 0]}>
        {renderLeg()}
      </group>

      {/* Low-poly pleated A-line skirt */}
      {bottomStyle === 'skirt' && (
        <group position={[0, 0.56, 0]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.37, 0.5, 0.36, 8]} />
            <meshStandardMaterial color={avatar.pants} roughness={0.86} flatShading />
          </mesh>
          {/* Waistband */}
          <mesh position={[0, 0.16, 0]}>
            <cylinderGeometry args={[0.38, 0.38, 0.06, 8]} />
            <meshStandardMaterial color={avatar.pants} roughness={0.8} flatShading />
          </mesh>
        </group>
      )}

      {/* Torso / Shirt */}
      <mesh position={[0, 0.96, 0]} castShadow receiveShadow>
        <boxGeometry
          args={[
            shirtStyle === 'hoodie' ? 0.78 : 0.74,
            0.72,
            shirtStyle === 'hoodie' ? 0.48 : 0.44,
          ]}
        />
        <meshStandardMaterial color={avatar.shirt} roughness={0.85} flatShading />
      </mesh>

      {/* Shirt style accents */}
      {shirtStyle === 'uniform' && (
        <>
          {/* Shirt collar */}
          <mesh position={[-0.14, 1.3, 0.14]} rotation={[0.15, 0, -0.25]}>
            <boxGeometry args={[0.22, 0.08, 0.22]} />
            <meshStandardMaterial color={avatar.shirt} roughness={0.82} flatShading />
          </mesh>
          <mesh position={[0.14, 1.3, 0.14]} rotation={[0.15, 0, 0.25]}>
            <boxGeometry args={[0.22, 0.08, 0.22]} />
            <meshStandardMaterial color={avatar.shirt} roughness={0.82} flatShading />
          </mesh>
        </>
      )}

      {shirtStyle === 'tshirt' && (
        <mesh position={[0, 1.3, 0.16]}>
          <boxGeometry args={[0.3, 0.06, 0.14]} />
          <meshStandardMaterial color={avatar.skin} roughness={0.82} flatShading />
        </mesh>
      )}

      {shirtStyle === 'hoodie' && (
        <>
          {/* Hood resting on back of neck */}
          <mesh position={[0, 1.34, -0.22]} rotation={[-0.2, 0, 0]} castShadow>
            <boxGeometry args={[0.56, 0.22, 0.28]} />
            <meshStandardMaterial color={avatar.shirt} roughness={0.88} flatShading />
          </mesh>
          {/* Front kangaroo pocket */}
          <mesh position={[0, 0.78, 0.245]} castShadow>
            <boxGeometry args={[0.46, 0.22, 0.06]} />
            <meshStandardMaterial color={avatar.shirt} roughness={0.9} flatShading />
          </mesh>
          {/* Drawstrings */}
          <mesh position={[-0.08, 1.15, 0.25]}>
            <boxGeometry args={[0.03, 0.22, 0.02]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.8} />
          </mesh>
          <mesh position={[0.08, 1.15, 0.25]}>
            <boxGeometry args={[0.03, 0.22, 0.02]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.8} />
          </mesh>
        </>
      )}

      {/* Optional Tie */}
      {showTie && (
        <group position={[0, 0.98, shirtStyle === 'hoodie' ? 0.255 : 0.235]}>
          <mesh position={[0, 0.22, 0]}>
            <boxGeometry args={[0.14, 0.09, 0.04]} />
            <meshStandardMaterial color={tieColor} roughness={0.78} flatShading />
          </mesh>
          <mesh position={[0, -0.02, 0]}>
            <boxGeometry args={[0.11, 0.4, 0.04]} />
            <meshStandardMaterial color={tieColor} roughness={0.78} flatShading />
          </mesh>
        </group>
      )}

      {/* Backpack */}
      {avatar.bag !== 'none' && (
        <mesh position={[0, 0.98, shirtStyle === 'hoodie' ? -0.34 : -0.31]} castShadow>
          <boxGeometry args={[0.52, 0.52, 0.22]} />
          <meshStandardMaterial color={avatar.bag} roughness={0.85} flatShading />
        </mesh>
      )}

      {/* Arms pivoted from shoulders */}
      <group ref={leftArmRef} position={[-0.5, 1.24, 0]}>
        {renderArm()}
      </group>
      <group ref={rightArmRef} position={[0.5, 1.24, 0]}>
        {renderArm()}
        {isHoldingRod && (
          <group
            position={[0.02, -0.5, 0.14]}
            rotation={[isFishing ? 0.95 : 0.65, 0, -0.08]}
          >
            {/* Cork handle */}
            <mesh position={[0, 0.08, 0.02]} castShadow>
              <cylinderGeometry args={[0.032, 0.036, 0.34, 6]} />
              <meshStandardMaterial color="#b07d4f" roughness={0.9} flatShading />
            </mesh>
            {/* Reel */}
            <mesh position={[0, 0.24, 0.06]} castShadow>
              <cylinderGeometry args={[0.055, 0.055, 0.07, 6]} />
              <meshStandardMaterial color="#d1d5db" roughness={0.4} metalness={0.45} />
            </mesh>
            {/* Rod shaft */}
            <mesh
              position={[0, 0.92, 0.02]}
              geometry={ROD_SHAFT_GEO}
              material={rodShaftMat}
              castShadow
            />
            {/* Rod tip accent */}
            <mesh position={[0, 1.66, 0.02]}>
              <sphereGeometry args={[0.026, 6, 6]} />
              <meshStandardMaterial color="#ef4444" roughness={0.4} />
            </mesh>
          </group>
        )}
        {isHoldingGift && heldItemId && <HeldGiftMesh itemId={heldItemId} />}
      </group>

      {/* Two-hand held fish centered between both palms (or raised overhead when showing off) */}
      {isHoldingFish && heldItemId && (
        <HeldFishModel fishId={heldItemId} isShowingOff={isShowingOff} />
      )}

      {/* Ephemeral owner-spawned secret models (2-hand hold + G show-off) */}
      {isHoldingSecret && heldItemId && (
        <HeldSecretModel
          itemId={heldItemId}
          scale={heldItemScale}
          isShowingOff={isShowingOff}
        />
      )}

      {/* Pastel floating hearts for love emote or hand-holding */}
      {showHearts && <PastelFloatingHearts anchor={heartAnchor} />}

      {/* Head */}
      <mesh position={[0, 1.66, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.64, 0.62, 0.62]} />
        <meshStandardMaterial color={avatar.skin} roughness={0.82} flatShading />
      </mesh>

      {/* Hair Styles */}
      {avatar.hairStyle === 'short' && (
        <>
          <mesh position={[0, 1.94, 0.0]} castShadow>
            <boxGeometry args={[0.7, 0.24, 0.7]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0, 1.72, -0.31]}>
            <boxGeometry args={[0.7, 0.36, 0.12]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
        </>
      )}

      {avatar.hairStyle === 'bob' && (
        <>
          <mesh position={[0, 1.95, 0.0]} castShadow>
            <boxGeometry args={[0.72, 0.24, 0.72]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0, 1.62, -0.3]} castShadow>
            <boxGeometry args={[0.72, 0.66, 0.16]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[-0.35, 1.56, 0]}>
            <boxGeometry args={[0.1, 0.56, 0.58]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0.35, 1.56, 0]}>
            <boxGeometry args={[0.1, 0.56, 0.58]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
        </>
      )}

      {avatar.hairStyle === 'long' && (
        <>
          {/* Crown + bangs */}
          <mesh position={[0, 1.95, 0.0]} castShadow>
            <boxGeometry args={[0.72, 0.24, 0.72]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          {/* Long flowing back hair */}
          <mesh position={[0, 1.32, -0.31]} castShadow>
            <boxGeometry args={[0.74, 1.18, 0.16]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          {/* Long side strands */}
          <mesh position={[-0.35, 1.44, 0.04]} castShadow>
            <boxGeometry args={[0.11, 0.82, 0.44]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0.35, 1.44, 0.04]} castShadow>
            <boxGeometry args={[0.11, 0.82, 0.44]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
        </>
      )}

      {avatar.hairStyle === 'ponytail' && (
        <>
          <mesh position={[0, 1.94, 0.0]} castShadow>
            <boxGeometry args={[0.7, 0.24, 0.7]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0, 1.72, -0.31]}>
            <boxGeometry args={[0.7, 0.4, 0.12]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          {/* Hair tie */}
          <mesh position={[0, 1.82, -0.4]}>
            <boxGeometry args={[0.18, 0.1, 0.1]} />
            <meshStandardMaterial color={hatColor} roughness={0.8} flatShading />
          </mesh>
          {/* High ponytail tail */}
          <mesh position={[0, 1.5, -0.48]} rotation={[0.22, 0, 0]} castShadow>
            <boxGeometry args={[0.24, 0.68, 0.2]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
        </>
      )}

      {avatar.hairStyle === 'twintails' && (
        <>
          <mesh position={[0, 1.95, 0.0]} castShadow>
            <boxGeometry args={[0.72, 0.24, 0.72]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0, 1.72, -0.31]}>
            <boxGeometry args={[0.72, 0.4, 0.12]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          {/* Left twintail */}
          <mesh position={[-0.44, 1.84, -0.08]}>
            <boxGeometry args={[0.12, 0.1, 0.12]} />
            <meshStandardMaterial color={hatColor} roughness={0.8} flatShading />
          </mesh>
          <mesh position={[-0.5, 1.48, -0.1]} rotation={[0, 0, -0.15]} castShadow>
            <boxGeometry args={[0.2, 0.72, 0.2]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          {/* Right twintail */}
          <mesh position={[0.44, 1.84, -0.08]}>
            <boxGeometry args={[0.12, 0.1, 0.12]} />
            <meshStandardMaterial color={hatColor} roughness={0.8} flatShading />
          </mesh>
          <mesh position={[0.5, 1.48, -0.1]} rotation={[0, 0, 0.15]} castShadow>
            <boxGeometry args={[0.2, 0.72, 0.2]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
        </>
      )}

      {avatar.hairStyle === 'spiky' && (
        <>
          <mesh position={[0, 1.94, 0.0]} castShadow>
            <boxGeometry args={[0.7, 0.22, 0.7]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[-0.16, 2.1, 0.06]} rotation={[0.2, 0, 0.22]} castShadow>
            <coneGeometry args={[0.12, 0.28, 4]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0.04, 2.12, -0.02]} rotation={[-0.1, 0, -0.08]} castShadow>
            <coneGeometry args={[0.13, 0.32, 4]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0.2, 2.08, 0.04]} rotation={[0.15, 0, -0.26]} castShadow>
            <coneGeometry args={[0.11, 0.26, 4]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
        </>
      )}

      {avatar.hairStyle === 'bun' && (
        <>
          <mesh position={[0, 1.94, 0.0]} castShadow>
            <boxGeometry args={[0.7, 0.22, 0.7]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0, 1.72, -0.31]}>
            <boxGeometry args={[0.7, 0.38, 0.12]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0, 2.14, -0.18]} castShadow>
            <dodecahedronGeometry args={[0.19, 0]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.9} flatShading />
          </mesh>
        </>
      )}

      {/* Eyes */}
      <mesh position={[-0.14, 1.64, 0.32]}>
        <boxGeometry args={[0.07, 0.09, 0.03]} />
        <meshStandardMaterial color="#2f2622" roughness={0.6} />
      </mesh>
      <mesh position={[0.14, 1.64, 0.32]}>
        <boxGeometry args={[0.07, 0.09, 0.03]} />
        <meshStandardMaterial color="#2f2622" roughness={0.6} />
      </mesh>

      {/* Glasses */}
      {avatar.glasses === 'round' && (
        <group position={[0, 1.64, 0.33]}>
          <mesh position={[-0.14, 0, 0]}>
            <torusGeometry args={[0.095, 0.018, 6, 12]} />
            <meshStandardMaterial color="#2f2622" roughness={0.4} metalness={0.4} />
          </mesh>
          <mesh position={[0.14, 0, 0]}>
            <torusGeometry args={[0.095, 0.018, 6, 12]} />
            <meshStandardMaterial color="#2f2622" roughness={0.4} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.01, 0]}>
            <boxGeometry args={[0.1, 0.02, 0.02]} />
            <meshStandardMaterial color="#2f2622" roughness={0.4} />
          </mesh>
        </group>
      )}
      {avatar.glasses === 'square' && (
        <group position={[0, 1.64, 0.33]}>
          <mesh position={[-0.14, 0, 0]}>
            <boxGeometry args={[0.2, 0.14, 0.025]} />
            <meshStandardMaterial color="#5b4636" roughness={0.4} transparent opacity={0.38} />
          </mesh>
          <mesh position={[0.14, 0, 0]}>
            <boxGeometry args={[0.2, 0.14, 0.025]} />
            <meshStandardMaterial color="#5b4636" roughness={0.4} transparent opacity={0.38} />
          </mesh>
          <mesh position={[0, 0.055, 0.008]}>
            <boxGeometry args={[0.52, 0.028, 0.025]} />
            <meshStandardMaterial color="#2f2622" roughness={0.4} />
          </mesh>
        </group>
      )}
      {avatar.glasses === 'sunglasses' && (
        <group position={[0, 1.64, 0.335]}>
          <mesh position={[-0.145, 0, 0]}>
            <boxGeometry args={[0.22, 0.14, 0.035]} />
            <meshStandardMaterial color="#1f2937" roughness={0.2} metalness={0.6} />
          </mesh>
          <mesh position={[0.145, 0, 0]}>
            <boxGeometry args={[0.22, 0.14, 0.035]} />
            <meshStandardMaterial color="#1f2937" roughness={0.2} metalness={0.6} />
          </mesh>
          <mesh position={[0, 0.05, 0]}>
            <boxGeometry args={[0.54, 0.032, 0.03]} />
            <meshStandardMaterial color="#111827" roughness={0.3} />
          </mesh>
        </group>
      )}

      {/* Hats & Head Accessories (using hatColor) */}
      {avatar.hat === 'cap' && (
        <group position={[0, 2.0, 0]}>
          <mesh position={[0, 0.08, -0.02]} castShadow>
            <boxGeometry args={[0.7, 0.24, 0.7]} />
            <meshStandardMaterial color={hatColor} roughness={0.75} flatShading />
          </mesh>
          <mesh position={[0, -0.02, 0.42]} castShadow>
            <boxGeometry args={[0.62, 0.06, 0.32]} />
            <meshStandardMaterial color={hatColor} roughness={0.82} flatShading />
          </mesh>
        </group>
      )}
      {avatar.hat === 'beanie' && (
        <group position={[0, 2.02, 0]}>
          <mesh position={[0, 0.06, -0.01]} castShadow>
            <dodecahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color={hatColor} roughness={0.92} flatShading />
          </mesh>
          <mesh position={[0, -0.04, 0]} castShadow>
            <boxGeometry args={[0.72, 0.14, 0.7]} />
            <meshStandardMaterial color={hatColor} roughness={0.95} flatShading />
          </mesh>
          <mesh position={[0, 0.42, 0]} castShadow>
            <dodecahedronGeometry args={[0.12, 0]} />
            <meshStandardMaterial color="#fff8f0" roughness={0.95} flatShading />
          </mesh>
        </group>
      )}
      {avatar.hat === 'bucket' && (
        <group position={[0, 2.02, 0]}>
          <mesh position={[0, -0.02, 0]} castShadow>
            <cylinderGeometry args={[0.56, 0.62, 0.08, 8]} />
            <meshStandardMaterial color={hatColor} roughness={0.85} flatShading />
          </mesh>
          <mesh position={[0, 0.14, 0]} castShadow>
            <cylinderGeometry args={[0.36, 0.42, 0.28, 8]} />
            <meshStandardMaterial color={hatColor} roughness={0.88} flatShading />
          </mesh>
        </group>
      )}
      {avatar.hat === 'bow' && (
        <group position={[0.26, 2.04, 0.18]} rotation={[0.1, 0.2, -0.22]}>
          <mesh position={[-0.12, 0, 0]} rotation={[0, 0, 0.28]} castShadow>
            <boxGeometry args={[0.18, 0.12, 0.07]} />
            <meshStandardMaterial color={hatColor} roughness={0.75} flatShading />
          </mesh>
          <mesh position={[0.12, 0, 0]} rotation={[0, 0, -0.28]} castShadow>
            <boxGeometry args={[0.18, 0.12, 0.07]} />
            <meshStandardMaterial color={hatColor} roughness={0.75} flatShading />
          </mesh>
          <mesh position={[0, 0, 0.01]} castShadow>
            <boxGeometry args={[0.08, 0.09, 0.09]} />
            <meshStandardMaterial color={hatColor} roughness={0.7} flatShading />
          </mesh>
        </group>
      )}
      {avatar.hat === 'crown' && (
        <group position={[0, 2.08, 0]}>
          <mesh position={[0, 0, 0]} castShadow>
            <cylinderGeometry args={[0.26, 0.28, 0.16, 6]} />
            <meshStandardMaterial color="#f5c84c" roughness={0.3} metalness={0.55} flatShading />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => {
            const ang = (i / 5) * Math.PI * 2
            return (
              <mesh
                key={i}
                position={[Math.sin(ang) * 0.2, 0.14, Math.cos(ang) * 0.2]}
                castShadow
              >
                <coneGeometry args={[0.07, 0.18, 4]} />
                <meshStandardMaterial color="#ffd966" roughness={0.25} metalness={0.6} flatShading />
              </mesh>
            )
          })}
        </group>
      )}
    </group>
  )
}
