import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import {
  getRemotePlayerIds,
  remotePlayersMap,
  subscribeRemoteRoster,
} from '../hooks/usePlayerSync'

const BACKPACK_PALETTE = ['#89b8e6', '#f4b96c', '#9cd198', '#c6a4e8', '#f09bb6']

function hashIdentity(id: string): number {
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

function RemotePlayerAvatar({ identity }: { identity: string }) {
  const groupRef = useRef<THREE.Group>(null)
  const bodyBounceRef = useRef<THREE.Group>(null)
  const leftLegRef = useRef<THREE.Mesh>(null)
  const rightLegRef = useRef<THREE.Mesh>(null)
  const leftArmRef = useRef<THREE.Mesh>(null)
  const rightArmRef = useRef<THREE.Mesh>(null)
  const walkPhaseRef = useRef(0)

  const targetPos = useMemo(() => new THREE.Vector3(), [])
  const backpackColor = useMemo(
    () => BACKPACK_PALETTE[hashIdentity(identity) % BACKPACK_PALETTE.length],
    [identity],
  )

  useFrame((_, delta) => {
    const group = groupRef.current
    const data = remotePlayersMap.get(identity)
    if (!group || !data) return

    const dt = Math.min(delta, 0.05)
    targetPos.set(data.x, data.y, data.z)
    group.position.lerp(targetPos, Math.min(1, dt * 10))

    let angleDiff = data.rotationY - group.rotation.y
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
    group.rotation.y += angleDiff * Math.min(1, dt * 10)

    if (data.isMoving) {
      walkPhaseRef.current += dt * 9.5
    } else {
      walkPhaseRef.current = 0
    }

    const swing = data.isMoving ? Math.sin(walkPhaseRef.current) * 0.65 : 0
    const bob = data.isMoving ? Math.abs(Math.sin(walkPhaseRef.current)) * 0.1 : 0

    if (bodyBounceRef.current) {
      bodyBounceRef.current.position.y = THREE.MathUtils.lerp(bodyBounceRef.current.position.y, bob, dt * 14)
    }
    if (leftLegRef.current && rightLegRef.current && leftArmRef.current && rightArmRef.current) {
      leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, swing, dt * 14)
      rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -swing, dt * 14)
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -swing * 0.85, dt * 14)
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, swing * 0.85, dt * 14)
    }
  })

  const initial = remotePlayersMap.get(identity)
  const startPos: [number, number, number] = initial ? [initial.x, initial.y, initial.z] : [0, 0, 0]
  const startRotY = initial ? initial.rotationY : 0

  return (
    <group ref={groupRef} position={startPos} rotation={[0, startRotY, 0]}>
      <group ref={bodyBounceRef}>
        <mesh ref={leftLegRef} position={[-0.2, 0.32, 0]} castShadow>
          <boxGeometry args={[0.26, 0.64, 0.28]} />
          <meshStandardMaterial color="#4e5e6e" roughness={0.85} flatShading />
        </mesh>
        <mesh ref={rightLegRef} position={[0.2, 0.32, 0]} castShadow>
          <boxGeometry args={[0.26, 0.64, 0.28]} />
          <meshStandardMaterial color="#4e5e6e" roughness={0.85} flatShading />
        </mesh>

        <mesh position={[0, 0.96, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.74, 0.72, 0.44]} />
          <meshStandardMaterial color="#fdfaf4" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, 0.96, 0.23]}>
          <boxGeometry args={[0.12, 0.42, 0.04]} />
          <meshStandardMaterial color="#4c8c64" roughness={0.8} flatShading />
        </mesh>

        <mesh position={[0, 0.98, -0.31]} castShadow>
          <boxGeometry args={[0.52, 0.52, 0.22]} />
          <meshStandardMaterial color={backpackColor} roughness={0.85} flatShading />
        </mesh>

        <mesh ref={leftArmRef} position={[-0.5, 0.96, 0]} castShadow>
          <boxGeometry args={[0.22, 0.62, 0.24]} />
          <meshStandardMaterial color="#fdfaf4" roughness={0.85} flatShading />
        </mesh>
        <mesh ref={rightArmRef} position={[0.5, 0.96, 0]} castShadow>
          <boxGeometry args={[0.22, 0.62, 0.24]} />
          <meshStandardMaterial color="#fdfaf4" roughness={0.85} flatShading />
        </mesh>

        <mesh position={[0, 1.66, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.64, 0.62, 0.62]} />
          <meshStandardMaterial color="#ffdfc4" roughness={0.82} flatShading />
        </mesh>
        <mesh position={[0, 1.92, -0.02]} castShadow>
          <boxGeometry args={[0.68, 0.24, 0.66]} />
          <meshStandardMaterial color="#47362e" roughness={0.9} flatShading />
        </mesh>
        <mesh position={[0, 1.72, -0.28]}>
          <boxGeometry args={[0.66, 0.34, 0.14]} />
          <meshStandardMaterial color="#47362e" roughness={0.9} flatShading />
        </mesh>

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

export default function RemotePlayers() {
  const [playerIds, setPlayerIds] = useState<string[]>(() => getRemotePlayerIds())

  useEffect(() => {
    return subscribeRemoteRoster(() => {
      setPlayerIds(getRemotePlayerIds())
    })
  }, [])

  return (
    <group>
      {playerIds.map((id) => (
        <RemotePlayerAvatar key={id} identity={id} />
      ))}
    </group>
  )
}
