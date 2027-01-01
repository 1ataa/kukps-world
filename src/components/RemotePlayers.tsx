import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import {
  DEFAULT_AVATAR,
  SHOW_OFF_DURATION_MS,
  getHandHoldFollowerPos,
  getLocalIdentity,
  getRemotePlayerIds,
  heldLeaderPoseRef,
  isSecretItemId,
  localPlayerState,
  remotePlayerGroupsMap,
  remotePlayersMap,
  setSelectedProfileId,
  smoothedPlayerTransforms,
  subscribeRemoteChat,
  subscribeRemoteRoster,
  type AvatarConfig,
  type HoldingRole,
  type PlayerEmote,
} from '../hooks/usePlayerSync'
import { isFishItemId } from '../hooks/useGameEconomy'
import AvatarMesh from './AvatarMesh'
import PlayerNameSprite from './PlayerNameSprite'
import { getSyncedCarouselPose, getSyncedSwingPose } from './ParkAttractions'
import { useAppSettings } from '../hooks/useAppSettings'

const CHAT_VISIBLE_MS = 5000
const NAME_TAG_MAX_RANGE = 24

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
  const [rodColor, setRodColor] = useState<string | undefined>(
    () => remotePlayersMap.get(identity)?.rodColor,
  )
  const [heldItemId, setHeldItemId] = useState<string | null>(
    () => remotePlayersMap.get(identity)?.heldItemId ?? null,
  )
  const [heldItemScale, setHeldItemScale] = useState<number | undefined>(
    () => remotePlayersMap.get(identity)?.heldItemScale,
  )
  const [isOwner, setIsOwner] = useState<boolean>(
    () => Boolean(remotePlayersMap.get(identity)?.isOwner),
  )
  const [isShowingOff, setIsShowingOff] = useState(false)
  const [bubbleText, setBubbleText] = useState<string>('')
  const [withinLabelRange, setWithinLabelRange] = useState<boolean>(true)
  const [remoteEmote, setRemoteEmote] = useState<PlayerEmote>(
    () => remotePlayersMap.get(identity)?.emote ?? 'idle',
  )
  const [remoteHoldingRole, setRemoteHoldingRole] = useState<HoldingRole | null>(
    () => remotePlayersMap.get(identity)?.holdingRole ?? null,
  )

  const targetPos = useMemo(() => new THREE.Vector3(), [])

  // Register live root THREE.Group ref so Follower's single deterministic useFrame
  // can update Leader + Follower + Camera in one ordered pass without priority > 0.
  useEffect(() => {
    const g = groupRef.current
    if (g) remotePlayerGroupsMap.set(identity, g)
    return () => {
      if (remotePlayerGroupsMap.get(identity) === g) {
        remotePlayerGroupsMap.delete(identity)
      }
    }
  }, [identity])

  useEffect(() => {
    const checkDist = () => {
      const data = remotePlayersMap.get(identity)
      if (!data) return
      const d = Math.hypot(localPlayerState.x - data.x, localPlayerState.z - data.z)
      const near = d <= NAME_TAG_MAX_RANGE
      setWithinLabelRange((prev) => (prev === near ? prev : near))
      setRemoteEmote((prev) => (prev === data.emote ? prev : data.emote))
      const nextRole = data.holdingRole ?? null
      setRemoteHoldingRole((prev) => (prev === nextRole ? prev : nextRole))
      const nextOwner = Boolean(data.isOwner)
      setIsOwner((prev) => (prev === nextOwner ? prev : nextOwner))
      const nextScale = data.heldItemScale
      setHeldItemScale((prev) => (prev === nextScale ? prev : nextScale))
      const nextRodColor = data.rodColor
      setRodColor((prev) => (prev === nextRodColor ? prev : nextRodColor))
      const nextHoldingRod = Boolean(data.isHoldingRod)
      setHoldingRod((prev) => (prev === nextHoldingRod ? prev : nextHoldingRod))
      const nextFishing = Boolean(data.isFishing)
      setFishing((prev) => (prev === nextFishing ? prev : nextFishing))
      const nextHeld = data.heldItemId ?? null
      setHeldItemId((prev) => (prev === nextHeld ? prev : nextHeld))
      const holdingTwoHand =
        !nextHoldingRod && (isFishItemId(nextHeld) || isSecretItemId(nextHeld))
      const showingOffNow =
        holdingTwoHand &&
        Boolean(data.showOffAt && Date.now() - data.showOffAt < SHOW_OFF_DURATION_MS)
      setIsShowingOff((prev) => (prev === showingOffNow ? prev : showingOffNow))
    }
    checkDist()
    const id = window.setInterval(checkDist, 180)
    return () => window.clearInterval(id)
  }, [identity])

  useEffect(() => {
    let timer: number | null = null
    return subscribeRemoteChat(identity, () => {
      const data = remotePlayersMap.get(identity)
      if (!data) return
      setDisplayName(data.name || identity)
      setAvatar(data.avatar ?? { ...DEFAULT_AVATAR })
      setHoldingRod(Boolean(data.isHoldingRod))
      setFishing(Boolean(data.isFishing))
      setRodColor(data.rodColor)
      setHeldItemId(data.heldItemId ?? null)
      if (data.chatText && Date.now() - data.chatTimestamp < CHAT_VISIBLE_MS) {
        setBubbleText(data.chatText)
        if (timer !== null) window.clearTimeout(timer)
        const remaining = Math.max(0, CHAT_VISIBLE_MS - (Date.now() - data.chatTimestamp))
        timer = window.setTimeout(() => setBubbleText(''), remaining)
      }
    })
  }, [identity])

  useFrame((state, delta) => {
    const group = groupRef.current
    const data = remotePlayersMap.get(identity)
    if (!group || !data) return

    const dt = Math.min(delta, 0.05)
    const prevX = group.position.x
    const prevZ = group.position.z

    const isMyHeldLeader =
      localPlayerState.holdingRole === 'follower' &&
      localPlayerState.holdingWithId === identity
    const isSeatedOrRiding = Boolean(
      data.currentSeatId || data.ridingId || data.emote === 'sit',
    )

    let effectiveSpeed = 0
    let effectiveMoving = !isSeatedOrRiding && data.isMoving

    // Lock remote riders directly onto this client's synchronized carousel horse or swing seat
    // so there is zero angular offset/lag between peers and riders never appear standing/walking.
    const carouselMatch = data.ridingId?.match(/^carousel-(\d)$/)
    const swingMatch = data.ridingId?.match(/^swing-(\d)$/)

    if (carouselMatch) {
      const idx = Number(carouselMatch[1])
      const pose = getSyncedCarouselPose(idx)
      group.position.set(pose.x, pose.y, pose.z)
      group.rotation.y = pose.rotY
      effectiveSpeed = 0
      effectiveMoving = false
    } else if (swingMatch) {
      const idx = Number(swingMatch[1])
      const pose = getSyncedSwingPose(idx)
      group.position.set(pose.x, pose.y, pose.z)
      group.rotation.y = pose.rotY
      effectiveSpeed = 0
      effectiveMoving = false
    } else if (isMyHeldLeader) {
      // Skip transform updates here — PlayerCharacter's single useFrame owns Leader + Follower + Camera
      // in one deterministic order to eliminate 1-frame phase jitter.
      effectiveSpeed = heldLeaderPoseRef.id === identity ? heldLeaderPoseRef.speed : 0
      effectiveMoving = !isSeatedOrRiding && (effectiveSpeed > 0.2 || data.isMoving)
    } else if (data.holdingRole === 'follower' && data.holdingWithId) {
      // Deterministic lead-follow kinematics on Leader's screen & 3rd-player screens
      const myId = getLocalIdentity()
      const leaderIsLocal = Boolean(myId && data.holdingWithId === myId)
      const smoothedLeader = smoothedPlayerTransforms.get(data.holdingWithId)
      const rawLeader = leaderIsLocal
        ? localPlayerState
        : remotePlayersMap.get(data.holdingWithId)
      const leader = smoothedLeader ?? (rawLeader ? {
        x: rawLeader.x,
        y: rawLeader.y,
        z: rawLeader.z,
        rotationY: rawLeader.rotationY,
        speed: rawLeader.isMoving ? 6.4 : 0,
      } : null)

      if (leader) {
        const locked = getHandHoldFollowerPos(leader.x, leader.y, leader.z, leader.rotationY)
        const followAlpha = 1 - Math.exp(-(leaderIsLocal ? 26 : 16) * dt)
        targetPos.set(locked.x, locked.y, locked.z)
        group.position.lerp(targetPos, followAlpha)
        const deltaYaw = Math.atan2(
          Math.sin(locked.rotationY - group.rotation.y),
          Math.cos(locked.rotationY - group.rotation.y),
        )
        if (Math.abs(deltaYaw) >= 0.002) {
          group.rotation.y += deltaYaw * (1 - Math.exp(-10 * dt))
        }
        effectiveSpeed = leader.speed
        effectiveMoving = !isSeatedOrRiding && effectiveSpeed > 0.2
      } else {
        const posAlpha = 1 - Math.exp(-9 * dt)
        targetPos.set(data.x, data.y, data.z)
        group.position.lerp(targetPos, posAlpha)
        effectiveSpeed = dt > 0 ? Math.hypot(group.position.x - prevX, group.position.z - prevZ) / dt : 0
      }
    } else {
      // Frame-rate-independent smoothing tuned for ~12.5 Hz LiveKit packets (kPos=9, kYaw=8)
      const dx = data.x - group.position.x
      const dy = data.y - group.position.y
      const dz = data.z - group.position.z
      const distSq = dx * dx + dy * dy + dz * dz
      if (distSq > 16) {
        group.position.set(data.x, data.y, data.z)
      } else if (distSq >= 0.0001) {
        const posAlpha = 1 - Math.exp(-9 * dt)
        group.position.x += dx * posAlpha
        group.position.y += dy * posAlpha
        group.position.z += dz * posAlpha
      }

      const deltaYaw = Math.atan2(
        Math.sin(data.rotationY - group.rotation.y),
        Math.cos(data.rotationY - group.rotation.y),
      )
      if (Math.abs(deltaYaw) >= 0.002) {
        group.rotation.y += deltaYaw * (1 - Math.exp(-8 * dt))
      }

      effectiveSpeed = dt > 0 ? Math.hypot(group.position.x - prevX, group.position.z - prevZ) / dt : 0
      effectiveMoving = !isSeatedOrRiding && (data.isMoving || effectiveSpeed > 0.3)
    }

    if (!isMyHeldLeader) {
      smoothedPlayerTransforms.set(identity, {
        x: group.position.x,
        y: group.position.y,
        z: group.position.z,
        rotationY: group.rotation.y,
        speed: effectiveSpeed,
      })
    }

    const emote: PlayerEmote = isSeatedOrRiding ? 'sit' : data.emote
    if (effectiveMoving) {
      const walkRate = effectiveSpeed > 0.2 ? Math.min(14, Math.max(6.5, effectiveSpeed * 1.55)) : 9.5
      walkPhaseRef.current += dt * walkRate
      emoteTimeRef.current = 0
    } else {
      walkPhaseRef.current = 0
      emoteTimeRef.current += dt
    }

    const t = emoteTimeRef.current
    let bob = 0
    let bodyRotX = 0
    let bodyRotZ = 0
    let leftLegX = 0
    let rightLegX = 0
    let leftArmX = 0
    let rightArmX = 0
    let rightArmZ = 0
    let leftArmZ = 0

    if (effectiveMoving) {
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
    }

    if (data.isFlying) {
      bob = Math.sin(state.clock.elapsedTime * 3.4) * 0.1
      bodyRotX = effectiveMoving ? 0.18 : 0.04
      leftLegX = 0.22
      rightLegX = 0.34
      leftArmX = -0.15
      rightArmX = -0.15
      leftArmZ = -0.45 + Math.sin(state.clock.elapsedTime * 3.4) * 0.08
      rightArmZ = 0.45 - Math.sin(state.clock.elapsedTime * 3.4) * 0.08
    }

    if (data.holdingWithId) {
      const holdBob = Math.sin(state.clock.elapsedTime * 5) * 0.06
      if (data.holdingRole === 'leader') {
        rightArmX = 0.50 + holdBob
        rightArmZ = -0.14
      } else if (data.holdingRole === 'follower') {
        leftArmX = -0.52 + holdBob
        leftArmZ = 0.32
      }
    }

    const holdingTwoHandNow =
      !data.isHoldingRod && (isFishItemId(data.heldItemId) || isSecretItemId(data.heldItemId))
    const showingOffNow =
      holdingTwoHandNow &&
      Boolean(data.showOffAt && Date.now() - data.showOffAt < SHOW_OFF_DURATION_MS)

    if (showingOffNow) {
      leftArmX = -2.85
      rightArmX = -2.85
      leftArmZ = 0.16
      rightArmZ = -0.16
      if (!data.isMoving && emote !== 'sit') bob = Math.abs(Math.sin(t * 6)) * 0.08
    } else if (holdingTwoHandNow) {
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
  })

  const initial = remotePlayersMap.get(identity)
  const startPos: [number, number, number] = initial ? [initial.x, initial.y, initial.z] : [0, 0, 0]
  const startRotY = initial ? initial.rotationY : 0

  return (
    <group
      ref={groupRef}
      position={startPos}
      rotation={[0, startRotY, 0]}
      onClick={(e) => {
        e.stopPropagation()
        setSelectedProfileId(identity)
      }}
    >
      {/* Invisible click hitbox for effortless mobile tapping */}
      <mesh position={[0, 1.05, 0]}>
        <boxGeometry args={[0.95, 2.1, 0.75]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <AvatarMesh
        avatar={avatar}
        bodyBounceRef={bodyBounceRef}
        leftLegRef={leftLegRef}
        rightLegRef={rightLegRef}
        leftArmRef={leftArmRef}
        rightArmRef={rightArmRef}
        isHoldingRod={holdingRod}
        isFishing={fishing}
        rodColor={rodColor}
        heldItemId={heldItemId}
        heldItemScale={heldItemScale}
        isShowingOff={isShowingOff}
        showHearts={remoteHoldingRole === 'leader' || remoteEmote === 'love'}
        heartAnchor={
          remoteHoldingRole === 'leader' ? [0.37, 0.96, -0.24] : [0, 1.55, 0.38]
        }
      />

      {/* Name Tag (CanvasTexture sprite, hidden beyond 24 units) */}
      {!isPhotoMode && withinLabelRange && (
        <PlayerNameSprite
          name={displayName || identity}
          isOwner={isOwner}
          position={[0, 2.52, 0]}
        />
      )}

      {/* Speech Bubble */}
      {!isPhotoMode && withinLabelRange && bubbleText && (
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
