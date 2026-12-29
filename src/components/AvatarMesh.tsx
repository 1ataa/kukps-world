import type { RefObject } from 'react'
import type * as THREE from 'three'
import type { AvatarConfig } from '../hooks/usePlayerSync'

interface AvatarMeshProps {
  avatar: AvatarConfig
  bodyBounceRef: RefObject<THREE.Group | null>
  leftLegRef: RefObject<THREE.Group | null>
  rightLegRef: RefObject<THREE.Group | null>
  leftArmRef: RefObject<THREE.Group | null>
  rightArmRef: RefObject<THREE.Group | null>
}

export default function AvatarMesh({
  avatar,
  bodyBounceRef,
  leftLegRef,
  rightLegRef,
  leftArmRef,
  rightArmRef,
}: AvatarMeshProps) {
  return (
    <group ref={bodyBounceRef}>
      {/* Legs + Shoes */}
      <group ref={leftLegRef} position={[-0.2, 0.62, 0]}>
        <mesh position={[0, -0.24, 0]} castShadow>
          <boxGeometry args={[0.26, 0.48, 0.28]} />
          <meshStandardMaterial color={avatar.pants} roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, -0.54, 0.04]} castShadow>
          <boxGeometry args={[0.27, 0.16, 0.34]} />
          <meshStandardMaterial color={avatar.shoes} roughness={0.82} flatShading />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.2, 0.62, 0]}>
        <mesh position={[0, -0.24, 0]} castShadow>
          <boxGeometry args={[0.26, 0.48, 0.28]} />
          <meshStandardMaterial color={avatar.pants} roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, -0.54, 0.04]} castShadow>
          <boxGeometry args={[0.27, 0.16, 0.34]} />
          <meshStandardMaterial color={avatar.shoes} roughness={0.82} flatShading />
        </mesh>
      </group>

      {/* Torso / Shirt */}
      <mesh position={[0, 0.96, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.74, 0.72, 0.44]} />
        <meshStandardMaterial color={avatar.shirt} roughness={0.85} flatShading />
      </mesh>
      <mesh position={[0, 0.96, 0.23]}>
        <boxGeometry args={[0.12, 0.42, 0.04]} />
        <meshStandardMaterial color="#4c8c64" roughness={0.8} flatShading />
      </mesh>

      {/* Backpack */}
      {avatar.bag !== 'none' && (
        <mesh position={[0, 0.98, -0.31]} castShadow>
          <boxGeometry args={[0.52, 0.52, 0.22]} />
          <meshStandardMaterial color={avatar.bag} roughness={0.85} flatShading />
        </mesh>
      )}

      {/* Arms pivoted from shoulders */}
      <group ref={leftArmRef} position={[-0.5, 1.24, 0]}>
        <mesh position={[0, -0.24, 0]} castShadow>
          <boxGeometry args={[0.22, 0.48, 0.24]} />
          <meshStandardMaterial color={avatar.shirt} roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, -0.53, 0]} castShadow>
          <boxGeometry args={[0.2, 0.16, 0.21]} />
          <meshStandardMaterial color={avatar.skin} roughness={0.82} flatShading />
        </mesh>
      </group>
      <group ref={rightArmRef} position={[0.5, 1.24, 0]}>
        <mesh position={[0, -0.24, 0]} castShadow>
          <boxGeometry args={[0.22, 0.48, 0.24]} />
          <meshStandardMaterial color={avatar.shirt} roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, -0.53, 0]} castShadow>
          <boxGeometry args={[0.2, 0.16, 0.21]} />
          <meshStandardMaterial color={avatar.skin} roughness={0.82} flatShading />
        </mesh>
      </group>

      {/* Head */}
      <mesh position={[0, 1.66, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.64, 0.62, 0.62]} />
        <meshStandardMaterial color={avatar.skin} roughness={0.82} flatShading />
      </mesh>

      {/* Hair Styles (offset cleanly outside head bounds to prevent forehead z-fighting) */}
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

      {/* Hats */}
      {avatar.hat === 'cap' && (
        <group position={[0, 2.0, 0]}>
          <mesh position={[0, 0.08, -0.02]} castShadow>
            <boxGeometry args={[0.7, 0.24, 0.7]} />
            <meshStandardMaterial color="#059669" roughness={0.75} flatShading />
          </mesh>
          <mesh position={[0, -0.02, 0.42]} castShadow>
            <boxGeometry args={[0.62, 0.06, 0.32]} />
            <meshStandardMaterial color="#047857" roughness={0.75} flatShading />
          </mesh>
        </group>
      )}
      {avatar.hat === 'beanie' && (
        <group position={[0, 2.02, 0]}>
          <mesh position={[0, 0.06, -0.01]} castShadow>
            <dodecahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color="#e07a5f" roughness={0.92} flatShading />
          </mesh>
          <mesh position={[0, -0.04, 0]} castShadow>
            <boxGeometry args={[0.72, 0.14, 0.7]} />
            <meshStandardMaterial color="#c9654b" roughness={0.92} flatShading />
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
            <meshStandardMaterial color="#f5e6c8" roughness={0.85} flatShading />
          </mesh>
          <mesh position={[0, 0.14, 0]} castShadow>
            <cylinderGeometry args={[0.36, 0.42, 0.28, 8]} />
            <meshStandardMaterial color="#ebd7b2" roughness={0.85} flatShading />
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
