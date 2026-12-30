import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import {
  DEFAULT_AVATAR,
  SHOW_OFF_DURATION_MS,
  getRemotePlayerIds,
  remotePlayersMap,
  subscribeRemoteChat,
  subscribeRemoteRoster,
  type AvatarConfig,
} from '../hooks/usePlayerSync'
import { isFishItemId } from '../hooks/useGameEconomy'
import AvatarMesh from './AvatarMesh'
import { useAppSettings } from '../hooks/useAppSettings'

const CHAT_VISIBLE_MS = 5000

function RemotePlayerAvatar({ identity }: { identity: string }) {
  const { isPhotoMode } = useAppSettings()
  const groupRef = useRef<THREE.Group>(null)
  const bodyBounceRef = useRef<THREE.Group>(null)
  const leftLegRef = useRef<THREE.Group>(null)
  const rightLegRef = useRef<THREE.Group>(null)
  const leftArmRef = useRef<THREE.Group>(null)
  const rightArmRef = useRef<THREE.Group>(null)
  const walkPhaseRef = useRef(0)
  const emoteTimeRef = useRef(0)

  const [displayName, setDisplayName] = useState(
    () => remotePlayersMap.get(identity)?.name || identity,
  )
  const [avatar, setAvatar] = useState<AvatarConfig>(
    () => remotePlayersMap.get(identity)?.avatar ?? { ...DEFAULT_AVATAR },
  )
  const [holdingRod, setHoldingRod] = useState(
    () => Boolean(remotePlayersMap.get(identity)?.isHoldingRod),
  )
  const [fishing, setFishing] = useState(
    () => Boolean(remotePlayersMap.get(identity)?.isFishing),
  )
  const [heldItemId, setHeldItemId] = useState<string | null>(
    () => remotePlayersMap.get(identity)?.heldItemId ?? null,
  )
  const [isShowingOff, setIsShowingOff] = useState(false)
  const showOffActiveRef = useRef(false)
  const [bubbleText, setBubbleText] = useState<string>('')

  const targetPos = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    let timer: number | null = null
    return subscribeRemoteChat(identity, () => {
      const data = remotePlayersMap.get(identity)
      if (!data) return
      setDisplayName(data.name || identity)
      setAvatar(data.avatar ?? { ...DEFAULT_AVATAR })
      setHoldingRod(Boolean(data.isHoldingRod))
      setFishing(Boolean(data.isFishing))
      setHeldItemId(data.heldItemId ?? null)
      if (data.chatText && Date.now() - data.chatTimestamp < CHAT_VISIBLE_MS) {
        setBubbleText(data.chatText)
        if (timer !== null) window.clearTimeout(timer)
        const remaining = Math.max(0, CHAT_VISIBLE_MS - (Date.now() - data.chatTimestamp))
        timer = window.setTimeout(() => setBubbleText(''), remaining)
      }
    })
  }, [identity])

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

    const emote = data.emote
    if (data.isMoving) {
      walkPhaseRef.current += dt * 9.5
      emoteTimeRef.current = 0
    } else {
      walkPhaseRef.current = 0
      emoteTimeRef.current += dt
    }

    const t = emoteTimeRef.current
    let bob = 0
    let bodyRotZ = 0
    let leftLegX = 0
    let rightLegX = 0
    let leftArmX = 0
    let rightArmX = 0
    let rightArmZ = 0
    let leftArmZ = 0

    if (data.isMoving) {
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
    } else if (emote === 'sit') {
      bob = -0.28
      leftLegX = -Math.PI / 2.2
      rightLegX = -Math.PI / 2.2
      leftArmX = -0.25
      rightArmX = -0.25
    }

    if (data.isFishing !== fishing) setFishing(Boolean(data.isFishing))
    if (data.isHoldingRod !== holdingRod) setHoldingRod(Boolean(data.isHoldingRod))
    if ((data.heldItemId ?? null) !== heldItemId) setHeldItemId(data.heldItemId ?? null)

    const holdingFishNow = !data.isHoldingRod && isFishItemId(data.heldItemId)
    const showingOffNow =
      holdingFishNow &&
      Boolean(data.showOffAt && Date.now() - data.showOffAt < SHOW_OFF_DURATION_MS)
    if (showingOffNow !== showOffActiveRef.current) {
      showOffActiveRef.current = showingOffNow
      setIsShowingOff(showingOffNow)
    }

    if (showingOffNow) {
      leftArmX = -2.85
      rightArmX = -2.85
      leftArmZ = 0.16
      rightArmZ = -0.16
      if (!data.isMoving && emote !== 'sit') bob = Math.abs(Math.sin(t * 6)) * 0.08
    } else if (holdingFishNow) {
      leftArmX = -1.05
      rightArmX = -1.05
      leftArmZ = 0.22
      rightArmZ = -0.22
    } else if (!data.isMoving && data.isFishing) {
      rightArmX = -0.82 + Math.sin(t * 2.5) * 0.04
      rightArmZ = -0.06
    } else if (!data.isMoving && (data.isHoldingRod || data.heldItemId) && emote === 'idle') {
      rightArmX = -0.35
    }

    if (bodyBounceRef.current) {
      bodyBounceRef.current.position.y = THREE.MathUtils.lerp(bodyBounceRef.current.position.y, bob, dt * 14)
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
  })

  const initial = remotePlayersMap.get(identity)
  const startPos: [number, number, number] = initial ? [initial.x, initial.y, initial.z] : [0, 0, 0]
  const startRotY = initial ? initial.rotationY : 0

  return (
    <group ref={groupRef} position={startPos} rotation={[0, startRotY, 0]}>
      <AvatarMesh
        avatar={avatar}
        bodyBounceRef={bodyBounceRef}
        leftLegRef={leftLegRef}
        rightLegRef={rightLegRef}
        leftArmRef={leftArmRef}
        rightArmRef={rightArmRef}
        isHoldingRod={holdingRod}
        isFishing={fishing}
        heldItemId={heldItemId}
        isShowingOff={isShowingOff}
      />

      {/* Name Tag */}
      {!isPhotoMode && (
      <Html
        position={[0, 2.52, 0]}
        center
        distanceFactor={10}
        occlude={false}
        zIndexRange={[100, 0]}
        wrapperClass="html-pass-through"
        style={{ pointerEvents: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
      >
        <div
          style={{
            display: 'inline-block',
            padding: '2px 10px',
            borderRadius: 999,
            background: 'rgba(255, 255, 255, 0.92)',
            color: '#059669',
            fontSize: 12,
            fontWeight: 700,
            whiteSpace: 'nowrap',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)',
            pointerEvents: 'none',
          }}
        >
          {displayName || identity}
        </div>
      </Html>
      )}

      {/* Speech Bubble */}
      {!isPhotoMode && bubbleText && (
        <Html
          position={[0, 3.15, 0]}
          center
          distanceFactor={10}
          wrapperClass="html-pass-through"
          style={{ pointerEvents: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
        >
          <div style={{ position: 'relative', pointerEvents: 'none', width: 'max-content', maxWidth: 180 }}>
            <div
              style={{
                width: 'max-content',
                maxWidth: 180,
                padding: '6px 12px',
                borderRadius: 12,
                background: 'rgba(255, 255, 255, 0.96)',
                border: '1px solid rgba(5, 150, 105, 0.25)',
                color: '#1f2937',
                fontSize: 12,
                fontWeight: 500,
                lineHeight: 1.35,
                textAlign: 'center',
                whiteSpace: 'normal',
                overflowWrap: 'anywhere',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.14)',
              }}
            >
              {bubbleText}
            </div>
            <div
              style={{
                position: 'absolute',
                left: '50%',
                bottom: -5,
                width: 8,
                height: 8,
                background: 'rgba(255, 255, 255, 0.96)',
                borderRight: '1px solid rgba(5, 150, 105, 0.25)',
                borderBottom: '1px solid rgba(5, 150, 105, 0.25)',
                transform: 'translateX(-50%) rotate(45deg)',
              }}
            />
          </div>
        </Html>
      )}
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
