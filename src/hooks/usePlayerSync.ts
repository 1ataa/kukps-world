import { useEffect } from 'react'
import { useMaybeRoomContext } from '@livekit/components-react'
import { RemoteAudioTrack, RoomEvent, Track } from 'livekit-client'

export interface LocalPlayerTransform {
  x: number
  y: number
  z: number
  rotationY: number
  isMoving: boolean
}

export interface RemotePlayerState extends LocalPlayerTransform {
  identity: string
  lastSeen: number
}

interface PositionPacket {
  type: 'pos'
  x: number
  y: number
  z: number
  r: number
  m: boolean
}

const SYNC_INTERVAL_MS = 80
const HEARTBEAT_MS = 1500
const PROXIMITY_MIN_DIST = 3
const PROXIMITY_MAX_DIST = 18

const encoder = new TextEncoder()
const decoder = new TextDecoder()

// Shared mutable state updated from useFrame without triggering React re-renders
export const localPlayerState: LocalPlayerTransform = {
  x: 14,
  y: 0,
  z: 18,
  rotationY: Math.PI,
  isMoving: false,
}

export const remotePlayersMap = new Map<string, RemotePlayerState>()

type RosterListener = () => void
const rosterListeners = new Set<RosterListener>()

function notifyRosterListeners() {
  rosterListeners.forEach((listener) => listener())
}

export function subscribeRemoteRoster(listener: RosterListener): () => void {
  rosterListeners.add(listener)
  return () => {
    rosterListeners.delete(listener)
  }
}

export function getRemotePlayerIds(): string[] {
  return Array.from(remotePlayersMap.keys())
}

export function updateLocalPlayerState(
  x: number,
  y: number,
  z: number,
  rotationY: number,
  isMoving: boolean,
) {
  localPlayerState.x = x
  localPlayerState.y = y
  localPlayerState.z = z
  localPlayerState.rotationY = rotationY
  localPlayerState.isMoving = isMoving
}

function calcProximityVolume(dist: number): number {
  if (dist <= PROXIMITY_MIN_DIST) return 1
  if (dist >= PROXIMITY_MAX_DIST) return 0
  const t = 1 - (dist - PROXIMITY_MIN_DIST) / (PROXIMITY_MAX_DIST - PROXIMITY_MIN_DIST)
  return t * t
}

/**
 * Syncs local player position/rotation over LiveKit DataChannel
 * and applies distance-based proximity volume to remote audio tracks.
 * Must be rendered inside <LiveKitRoom>.
 */
export function usePlayerSync() {
  const room = useMaybeRoomContext()

  useEffect(() => {
    if (!room) return

    let lastSentX = NaN
    let lastSentY = NaN
    let lastSentZ = NaN
    let lastSentR = NaN
    let lastSentMoving = false
    let lastSentAt = 0

    const handleDataReceived = (payload: Uint8Array, participant?: { identity: string }) => {
      const identity = participant?.identity
      if (!identity || identity === room.localParticipant.identity) return

      try {
        const raw = JSON.parse(decoder.decode(payload)) as Partial<PositionPacket>
        if (
          raw.type !== 'pos' ||
          typeof raw.x !== 'number' ||
          typeof raw.y !== 'number' ||
          typeof raw.z !== 'number' ||
          typeof raw.r !== 'number'
        ) {
          return
        }

        const existed = remotePlayersMap.has(identity)
        remotePlayersMap.set(identity, {
          identity,
          x: raw.x,
          y: raw.y,
          z: raw.z,
          rotationY: raw.r,
          isMoving: Boolean(raw.m),
          lastSeen: Date.now(),
        })

        if (!existed) {
          notifyRosterListeners()
        }
      } catch {
        // Ignore non-position packets
      }
    }

    const handleParticipantDisconnected = (participant: { identity: string }) => {
      if (remotePlayersMap.delete(participant.identity)) {
        notifyRosterListeners()
      }
    }

    room.on(RoomEvent.DataReceived, handleDataReceived)
    room.on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected)

    const timerId = window.setInterval(() => {
      const now = Date.now()
      const dx = localPlayerState.x - lastSentX
      const dy = localPlayerState.y - lastSentY
      const dz = localPlayerState.z - lastSentZ
      const dr = localPlayerState.rotationY - lastSentR
      const moved =
        Math.abs(dx) > 0.015 ||
        Math.abs(dy) > 0.015 ||
        Math.abs(dz) > 0.015 ||
        Math.abs(dr) > 0.02 ||
        localPlayerState.isMoving !== lastSentMoving

      if (moved || now - lastSentAt > HEARTBEAT_MS) {
        const packet: PositionPacket = {
          type: 'pos',
          x: Math.round(localPlayerState.x * 100) / 100,
          y: Math.round(localPlayerState.y * 100) / 100,
          z: Math.round(localPlayerState.z * 100) / 100,
          r: Math.round(localPlayerState.rotationY * 100) / 100,
          m: localPlayerState.isMoving,
        }
        const bytes = encoder.encode(JSON.stringify(packet))
        room.localParticipant.publishData(bytes, { reliable: false }).catch(() => {})

        lastSentX = localPlayerState.x
        lastSentY = localPlayerState.y
        lastSentZ = localPlayerState.z
        lastSentR = localPlayerState.rotationY
        lastSentMoving = localPlayerState.isMoving
        lastSentAt = now
      }

      // Apply proximity voice volume to every remote participant's audio track
      room.remoteParticipants.forEach((participant) => {
        const state = remotePlayersMap.get(participant.identity)
        if (!state) return

        const rx = state.x - localPlayerState.x
        const ry = state.y - localPlayerState.y
        const rz = state.z - localPlayerState.z
        const dist = Math.sqrt(rx * rx + ry * ry + rz * rz)
        const volume = calcProximityVolume(dist)

        participant.audioTrackPublications.forEach((pub) => {
          if (pub.track && pub.track.kind === Track.Kind.Audio && pub.track instanceof RemoteAudioTrack) {
            pub.track.setVolume(volume)
          }
        })
      })
    }, SYNC_INTERVAL_MS)

    return () => {
      window.clearInterval(timerId)
      room.off(RoomEvent.DataReceived, handleDataReceived)
      room.off(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected)
      if (remotePlayersMap.size > 0) {
        remotePlayersMap.clear()
        notifyRosterListeners()
      }
    }
  }, [room])
}

export function PlayerSyncBridge() {
  usePlayerSync()
  return null
}
