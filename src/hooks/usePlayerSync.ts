import { useEffect } from 'react'
import { useMaybeRoomContext } from '@livekit/components-react'
import {
  RemoteAudioTrack,
  RoomEvent,
  Track,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
} from 'livekit-client'
import { appSettings, subscribeAppSettings } from './useAppSettings'

export type PlayerEmote = 'idle' | 'wave' | 'dance' | 'sit'
export type HairStyle =
  | 'short'
  | 'bob'
  | 'long'
  | 'ponytail'
  | 'twintails'
  | 'bun'
  | 'spiky'
  | 'bald'
export type HatStyle = 'none' | 'cap' | 'beanie' | 'bucket' | 'bow' | 'crown'
export type GlassesStyle = 'none' | 'round' | 'sunglasses' | 'square'
export type ShirtStyle = 'uniform' | 'tshirt' | 'hoodie'
export type BottomStyle = 'pants' | 'shorts' | 'skirt'

export interface AvatarConfig {
  skin: string
  hairColor: string
  hairStyle: HairStyle
  shirt: string
  shirtStyle: ShirtStyle
  showTie: boolean
  tieColor: string
  pants: string
  bottomStyle: BottomStyle
  shoes: string
  bag: string
  hat: HatStyle
  hatColor: string
  glasses: GlassesStyle
}

export const DEFAULT_AVATAR: AvatarConfig = {
  skin: '#ffdfc4',
  hairColor: '#47362e',
  hairStyle: 'short',
  shirt: '#fdfaf4',
  shirtStyle: 'uniform',
  showTie: true,
  tieColor: '#4c8c64',
  pants: '#4e5e6e',
  bottomStyle: 'pants',
  shoes: '#3f3a36',
  bag: '#f09bb6',
  hat: 'none',
  hatColor: '#059669',
  glasses: 'none',
}

export function normalizeAvatar(raw?: Partial<AvatarConfig> | null): AvatarConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_AVATAR }
  return {
    skin: typeof raw.skin === 'string' ? raw.skin : DEFAULT_AVATAR.skin,
    hairColor: typeof raw.hairColor === 'string' ? raw.hairColor : DEFAULT_AVATAR.hairColor,
    hairStyle: raw.hairStyle ?? DEFAULT_AVATAR.hairStyle,
    shirt: typeof raw.shirt === 'string' ? raw.shirt : DEFAULT_AVATAR.shirt,
    shirtStyle: raw.shirtStyle ?? DEFAULT_AVATAR.shirtStyle,
    showTie: typeof raw.showTie === 'boolean' ? raw.showTie : DEFAULT_AVATAR.showTie,
    tieColor: typeof raw.tieColor === 'string' ? raw.tieColor : DEFAULT_AVATAR.tieColor,
    pants: typeof raw.pants === 'string' ? raw.pants : DEFAULT_AVATAR.pants,
    bottomStyle: raw.bottomStyle ?? DEFAULT_AVATAR.bottomStyle,
    shoes: typeof raw.shoes === 'string' ? raw.shoes : DEFAULT_AVATAR.shoes,
    bag: typeof raw.bag === 'string' ? raw.bag : DEFAULT_AVATAR.bag,
    hat: raw.hat ?? DEFAULT_AVATAR.hat,
    hatColor: typeof raw.hatColor === 'string' ? raw.hatColor : DEFAULT_AVATAR.hatColor,
    glasses: raw.glasses ?? DEFAULT_AVATAR.glasses,
  }
}

export interface LocalPlayerTransform {
  x: number
  y: number
  z: number
  rotationY: number
  isMoving: boolean
  name: string
  emote: PlayerEmote
  avatar: AvatarConfig
  chatText: string
  chatTimestamp: number
  currentSeatId?: string | null
  ridingId?: string | null
  occupiedSlotId?: string | null
  occupiedAt?: number | null
  isHoldingRod?: boolean
  isFishing?: boolean
  heldItemId?: string | null
}

export interface RemotePlayerState extends LocalPlayerTransform {
  identity: string
  lastSeen: number
}

export interface SeatTarget {
  x: number
  y: number
  z: number
  rotationY: number
}

export interface ActiveRide {
  kind: 'carousel' | 'swing' | 'elephant'
  index: number
  id?: string
}

interface PositionPacket {
  type: 'pos'
  x: number
  y: number
  z: number
  r: number
  m: boolean
  n: string
  e: PlayerEmote
  a?: AvatarConfig
  currentSeatId?: string | null
  ridingId?: string | null
  occupiedSlotId?: string | null
  occupiedAt?: number | null
  isHoldingRod?: boolean
  isFishing?: boolean
  heldItemId?: string | null
}

interface ChatPacket {
  type: 'chat'
  id: string
  text: string
  timestamp: number
}

export interface BoardGamePacket {
  type: 'board_game'
  tableId: string
  game: 'xo' | 'checkers'
  board: unknown
  turn: string
  winner: string | null
  lastMoveBy?: string
  timestamp: number
}

export interface GiftGivePacket {
  type: 'gift_give'
  giftId: string
  fromId: string
  fromName: string
  toId: string
  itemId: string
  itemName: string
  sentAt: number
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
  name: 'ผู้เล่น',
  emote: 'idle',
  avatar: { ...DEFAULT_AVATAR },
  chatText: '',
  chatTimestamp: 0,
  currentSeatId: null,
  ridingId: null,
  occupiedSlotId: null,
  occupiedAt: null,
  isHoldingRod: false,
  isFishing: false,
  heldItemId: null,
}

export let localPlayerIdentity = ''

let occupancyNoticeText: string | null = null
const occupancyNoticeListeners = new Set<(text: string | null) => void>()
let occupancyNoticeTimer: number | null = null

export function showOccupancyNotice(text = 'มีคนนั่งอยู่') {
  occupancyNoticeText = text
  occupancyNoticeListeners.forEach((fn) => fn(text))
  if (occupancyNoticeTimer !== null) window.clearTimeout(occupancyNoticeTimer)
  occupancyNoticeTimer = window.setTimeout(() => {
    occupancyNoticeText = null
    occupancyNoticeTimer = null
    occupancyNoticeListeners.forEach((fn) => fn(null))
  }, 2000)
}

export function subscribeOccupancyNotice(listener: (text: string | null) => void): () => void {
  occupancyNoticeListeners.add(listener)
  listener(occupancyNoticeText)
  return () => {
    occupancyNoticeListeners.delete(listener)
  }
}

// Pending seat teleport consumed by PlayerCharacter inside useFrame
export let pendingSeatTarget: SeatTarget | null = null
export function setPendingSeatTarget(target: SeatTarget | null) {
  pendingSeatTarget = target
}

// Active moving ride (carousel horse / swing / elephant) cleared when stepping off or moving
export let activeRide: ActiveRide | null = null
export function setActiveRide(ride: ActiveRide | null) {
  activeRide = ride
}

export function setLocalSeatId(seatId: string | null) {
  if (localPlayerState.currentSeatId === seatId && localPlayerState.occupiedSlotId === seatId) return
  localPlayerState.currentSeatId = seatId
  localPlayerState.occupiedSlotId = seatId
  localPlayerState.occupiedAt = seatId ? Date.now() : null
  if (seatId) localPlayerState.ridingId = null
  notifyLocalUiListeners()
}

export function setLocalRidingId(ridingId: string | null) {
  if (localPlayerState.ridingId === ridingId && localPlayerState.occupiedSlotId === ridingId) return
  localPlayerState.ridingId = ridingId
  localPlayerState.occupiedSlotId = ridingId
  localPlayerState.occupiedAt = ridingId ? Date.now() : null
  if (ridingId) localPlayerState.currentSeatId = null
  notifyLocalUiListeners()
}

export function clearLocalOccupancy() {
  const changed =
    localPlayerState.currentSeatId !== null ||
    localPlayerState.ridingId !== null ||
    localPlayerState.occupiedSlotId !== null ||
    localPlayerState.occupiedAt !== null ||
    activeRide !== null
  localPlayerState.currentSeatId = null
  localPlayerState.ridingId = null
  localPlayerState.occupiedSlotId = null
  localPlayerState.occupiedAt = null
  activeRide = null
  if (changed) notifyLocalUiListeners()
}

/**
 * Unified single-occupancy check across all seats, rides, elephants, and campfire logs.
 */
export function isSlotOccupied(
  slotId: string,
  otherPlayers: Iterable<RemotePlayerState> = remotePlayersMap.values(),
  myId: string = localPlayerIdentity,
): boolean {
  for (const player of otherPlayers) {
    if (myId && player.identity === myId) continue
    if (
      player.occupiedSlotId === slotId ||
      player.currentSeatId === slotId ||
      player.ridingId === slotId
    ) {
      return true
    }
  }
  return false
}

export function isSeatOccupiedByOther(seatId: string): boolean {
  return isSlotOccupied(seatId)
}

export function isRidingOccupiedByOther(ridingId: string): boolean {
  return isSlotOccupied(ridingId)
}

export function setLocalFishingState(isHoldingRod: boolean, isFishing: boolean) {
  if (
    localPlayerState.isHoldingRod === isHoldingRod &&
    localPlayerState.isFishing === isFishing
  ) {
    return
  }
  localPlayerState.isHoldingRod = isHoldingRod
  localPlayerState.isFishing = isFishing
  notifyLocalUiListeners()
}

// Live bobber world target used to orient the local player toward the cast point
export let activeBobberTarget: { x: number; y: number; z: number } | null = null
export function setActiveBobberTarget(target: { x: number; y: number; z: number } | null) {
  activeBobberTarget = target
}

// Virtual touch controls read inside useFrame without triggering re-renders
export const virtualMoveInput = { x: 0, z: 0 }
export function setVirtualMoveInput(x: number, z: number) {
  virtualMoveInput.x = x
  virtualMoveInput.z = z
}

// Wardrobe UI open flag read inside useFrame to frame character cleanly above mobile bottom sheet
export let wardrobeOpen = false
export function setWardrobeOpen(open: boolean) {
  wardrobeOpen = open
}

export const remotePlayersMap = new Map<string, RemotePlayerState>()

type Listener = () => void
type BoardGameListener = (packet: BoardGamePacket) => void
type GiftGiveListener = (packet: GiftGivePacket) => void
const rosterListeners = new Set<Listener>()
const localUiListeners = new Set<Listener>()
const remoteChatListeners = new Map<string, Set<Listener>>()
const boardGameListeners = new Set<BoardGameListener>()
const giftGiveListeners = new Set<GiftGiveListener>()

let sendChatFn: ((text: string) => void) | null = null
let sendBoardGameFn: ((packet: BoardGamePacket) => void) | null = null
let sendGiftGiveFn: ((packet: GiftGivePacket) => void) | null = null

function notifyRosterListeners() {
  rosterListeners.forEach((listener) => listener())
}

function notifyLocalUiListeners() {
  localUiListeners.forEach((listener) => listener())
}

function notifyRemoteChatListeners(identity: string) {
  remoteChatListeners.get(identity)?.forEach((listener) => listener())
}

export function subscribeRemoteRoster(listener: Listener): () => void {
  rosterListeners.add(listener)
  return () => {
    rosterListeners.delete(listener)
  }
}

export function subscribeLocalUi(listener: Listener): () => void {
  localUiListeners.add(listener)
  return () => {
    localUiListeners.delete(listener)
  }
}

export function subscribeRemoteChat(identity: string, listener: Listener): () => void {
  let set = remoteChatListeners.get(identity)
  if (!set) {
    set = new Set()
    remoteChatListeners.set(identity, set)
  }
  set.add(listener)
  return () => {
    set?.delete(listener)
    if (set && set.size === 0) remoteChatListeners.delete(identity)
  }
}

export function subscribeBoardGame(listener: BoardGameListener): () => void {
  boardGameListeners.add(listener)
  return () => {
    boardGameListeners.delete(listener)
  }
}

export function sendBoardGamePacket(
  packet: Omit<BoardGamePacket, 'type' | 'timestamp'>,
) {
  const full: BoardGamePacket = {
    type: 'board_game',
    ...packet,
    timestamp: Date.now(),
  }
  sendBoardGameFn?.(full)
}

export function subscribeGiftGive(listener: GiftGiveListener): () => void {
  giftGiveListeners.add(listener)
  return () => {
    giftGiveListeners.delete(listener)
  }
}

export function sendGiftGivePacket(
  packet: Omit<GiftGivePacket, 'type' | 'sentAt' | 'fromId' | 'fromName'>,
) {
  const full: GiftGivePacket = {
    type: 'gift_give',
    ...packet,
    fromId: localPlayerIdentity,
    fromName: localPlayerState.name || 'ผู้เล่น',
    sentAt: Date.now(),
  }
  sendGiftGiveFn?.(full)
}

export function setLocalHeldItemId(itemId: string | null) {
  if (localPlayerState.heldItemId === itemId) return
  localPlayerState.heldItemId = itemId
  notifyLocalUiListeners()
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

export function setLocalName(name: string) {
  const cleaned = name.trim() || 'ผู้เล่น'
  if (localPlayerState.name === cleaned) return
  localPlayerState.name = cleaned
  notifyLocalUiListeners()
}

export function setLocalEmote(emote: PlayerEmote) {
  if (localPlayerState.emote === emote) return
  localPlayerState.emote = emote
  notifyLocalUiListeners()
}

export function setLocalAvatar(partial: Partial<AvatarConfig>) {
  localPlayerState.avatar = { ...localPlayerState.avatar, ...partial }
  notifyLocalUiListeners()
}

export function sendLocalChat(text: string) {
  const cleaned = text.trim()
  if (!cleaned) return
  const timestamp = Date.now()
  localPlayerState.chatText = cleaned
  localPlayerState.chatTimestamp = timestamp
  notifyLocalUiListeners()
  sendChatFn?.(cleaned)
}

function calcProximityVolume(dist: number): number {
  if (dist <= PROXIMITY_MIN_DIST) return 1
  if (dist >= PROXIMITY_MAX_DIST) return 0
  const t = 1 - (dist - PROXIMITY_MIN_DIST) / (PROXIMITY_MAX_DIST - PROXIMITY_MIN_DIST)
  return t * t
}

function calcFinalVoiceGain(proximityFactor: number): number {
  if (appSettings.voiceMuted || appSettings.voiceVolume <= 0 || proximityFactor <= 0) {
    return 0
  }
  return Math.pow(Math.min(1, Math.max(0, appSettings.voiceVolume)), 1.5) * proximityFactor
}

// Dedicated singleton Web Audio API context for LiveKit remote voice (separate from Lo-fi BGM)
interface VoiceGainEntry {
  source: MediaStreamAudioSourceNode
  gain: GainNode
  mediaStreamTrackId: string
}

let voiceAudioCtx: AudioContext | null = null
const voiceGainNodes = new Map<string, VoiceGainEntry>()

function getVoiceAudioContext(): AudioContext | null {
  if (voiceAudioCtx) return voiceAudioCtx
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    const ctx = new AudioCtx()
    ctx.addEventListener('statechange', () => {
      const state = ctx.state as string
      if (!document.hidden && (state === 'suspended' || state === 'interrupted')) {
        ctx.resume().catch(() => {})
      }
    })
    voiceAudioCtx = ctx
    return ctx
  } catch {
    return null
  }
}

function resumeVoiceAudioContext() {
  const ctx = getVoiceAudioContext()
  if (!ctx) return
  const state = ctx.state as string
  if (state === 'suspended' || state === 'interrupted') {
    ctx.resume().catch(() => {})
  }
}

function detachVoiceNode(trackKey: string) {
  const entry = voiceGainNodes.get(trackKey)
  if (!entry) return
  try {
    entry.source.disconnect()
  } catch {
    // Ignore disconnect errors
  }
  try {
    entry.gain.disconnect()
  } catch {
    // Ignore disconnect errors
  }
  voiceGainNodes.delete(trackKey)
}

function ensureVoiceNode(trackKey: string, track: RemoteAudioTrack): VoiceGainEntry | null {
  const mst = track.mediaStreamTrack
  if (!mst || mst.readyState === 'ended') return null
  const ctx = getVoiceAudioContext()
  if (!ctx) return null

  const existing = voiceGainNodes.get(trackKey)
  if (existing) {
    if (existing.mediaStreamTrackId === mst.id) return existing
    detachVoiceNode(trackKey)
  }

  try {
    // Ensure underlying <audio> elements stay muted so Web Audio GainNode is the sole audio output
    for (const el of track.attachedElements) {
      el.muted = true
    }
    const stream = new MediaStream([mst])
    const source = ctx.createMediaStreamSource(stream)
    const gain = ctx.createGain()
    gain.gain.value = 0
    source.connect(gain)
    gain.connect(ctx.destination)
    const entry: VoiceGainEntry = { source, gain, mediaStreamTrackId: mst.id }
    voiceGainNodes.set(trackKey, entry)
    return entry
  } catch {
    return null
  }
}

function detachAllVoiceNodes() {
  for (const key of Array.from(voiceGainNodes.keys())) {
    detachVoiceNode(key)
  }
}

function isValidEmote(value: unknown): value is PlayerEmote {
  return value === 'idle' || value === 'wave' || value === 'dance' || value === 'sit'
}

/**
 * Syncs local player position/rotation/name/emote and chat messages over LiveKit DataChannel
 * and applies distance-based proximity volume to remote audio tracks.
 * Must be rendered inside <LiveKitRoom>.
 */
export function usePlayerSync() {
  const room = useMaybeRoomContext()

  useEffect(() => {
    if (!room) return
    localPlayerIdentity = room.localParticipant.identity

    let lastSentX = NaN
    let lastSentY = NaN
    let lastSentZ = NaN
    let lastSentR = NaN
    let lastSentMoving = false
    let lastSentName = ''
    let lastSentEmote: PlayerEmote = 'idle'
    let lastSentAvatarJson = ''
    let lastSentSlotId: string | null = null
    let lastSentOccupiedAt: number | null = null
    let lastSentHoldingRod = false
    let lastSentFishing = false
    let lastSentHeldItemId: string | null = null
    let lastSentAt = 0

    sendChatFn = (text: string) => {
      const packet: ChatPacket = {
        type: 'chat',
        id: room.localParticipant.identity,
        text,
        timestamp: Date.now(),
      }
      const bytes = encoder.encode(JSON.stringify(packet))
      room.localParticipant.publishData(bytes, { reliable: true }).catch(() => {})
    }

    sendBoardGameFn = (packet: BoardGamePacket) => {
      const bytes = encoder.encode(JSON.stringify(packet))
      room.localParticipant.publishData(bytes, { reliable: true }).catch(() => {})
    }

    sendGiftGiveFn = (packet: GiftGivePacket) => {
      const bytes = encoder.encode(JSON.stringify(packet))
      room.localParticipant.publishData(bytes, { reliable: true }).catch(() => {})
    }

    const handleDataReceived = (payload: Uint8Array, participant?: { identity: string }) => {
      const identity = participant?.identity
      if (!identity || identity === room.localParticipant.identity) return

      try {
        const raw = JSON.parse(decoder.decode(payload)) as Partial<Omit<PositionPacket, 'type'>> &
          Partial<Omit<ChatPacket, 'type'>> &
          Partial<Omit<BoardGamePacket, 'type'>> &
          Partial<Omit<GiftGivePacket, 'type'>> & { type?: string }

        if (
          raw.type === 'gift_give' &&
          typeof raw.giftId === 'string' &&
          typeof raw.toId === 'string' &&
          typeof raw.itemId === 'string'
        ) {
          const packet: GiftGivePacket = {
            type: 'gift_give',
            giftId: raw.giftId,
            fromId: typeof raw.fromId === 'string' ? raw.fromId : identity,
            fromName: typeof raw.fromName === 'string' ? raw.fromName : identity,
            toId: raw.toId,
            itemId: raw.itemId,
            itemName: typeof raw.itemName === 'string' ? raw.itemName : raw.itemId,
            sentAt: typeof raw.sentAt === 'number' ? raw.sentAt : Date.now(),
          }
          giftGiveListeners.forEach((listener) => listener(packet))
          return
        }

        if (raw.type === 'board_game' && typeof raw.tableId === 'string' && (raw.game === 'xo' || raw.game === 'checkers')) {
          const packet: BoardGamePacket = {
            type: 'board_game',
            tableId: raw.tableId,
            game: raw.game,
            board: raw.board,
            turn: typeof raw.turn === 'string' ? raw.turn : '',
            winner: typeof raw.winner === 'string' ? raw.winner : null,
            lastMoveBy: typeof raw.lastMoveBy === 'string' ? raw.lastMoveBy : undefined,
            timestamp: typeof raw.timestamp === 'number' ? raw.timestamp : Date.now(),
          }
          boardGameListeners.forEach((listener) => listener(packet))
          return
        }

        if (raw.type === 'chat' && typeof raw.text === 'string') {
          const senderId = typeof raw.id === 'string' && raw.id ? raw.id : identity
          const existing = remotePlayersMap.get(senderId)
          const timestamp = typeof raw.timestamp === 'number' ? raw.timestamp : Date.now()
          if (existing) {
            existing.chatText = raw.text
            existing.chatTimestamp = timestamp
            existing.lastSeen = Date.now()
          } else {
            remotePlayersMap.set(senderId, {
              identity: senderId,
              x: 0,
              y: 0,
              z: 0,
              rotationY: 0,
              isMoving: false,
              name: senderId,
              emote: 'idle',
              avatar: { ...DEFAULT_AVATAR },
              chatText: raw.text,
              chatTimestamp: timestamp,
              lastSeen: Date.now(),
            })
            notifyRosterListeners()
          }
          notifyRemoteChatListeners(senderId)
          return
        }

        if (
          raw.type !== 'pos' ||
          typeof raw.x !== 'number' ||
          typeof raw.y !== 'number' ||
          typeof raw.z !== 'number' ||
          typeof raw.r !== 'number'
        ) {
          return
        }

        const existing = remotePlayersMap.get(identity)
        const name = typeof raw.n === 'string' && raw.n.trim() ? raw.n.trim() : existing?.name || identity
        const emote: PlayerEmote = isValidEmote(raw.e) ? raw.e : 'idle'
        const avatar: AvatarConfig = raw.a
          ? normalizeAvatar(raw.a)
          : existing?.avatar ?? { ...DEFAULT_AVATAR }
        const currentSeatId =
          typeof raw.currentSeatId === 'string' ? raw.currentSeatId : null
        const ridingId =
          typeof raw.ridingId === 'string' ? raw.ridingId : null
        const occupiedSlotId =
          typeof raw.occupiedSlotId === 'string'
            ? raw.occupiedSlotId
            : currentSeatId ?? ridingId ?? null
        const occupiedAt =
          typeof raw.occupiedAt === 'number' ? raw.occupiedAt : null
        const isHoldingRod = typeof raw.isHoldingRod === 'boolean' ? raw.isHoldingRod : false
        const isFishing = typeof raw.isFishing === 'boolean' ? raw.isFishing : false
        const heldItemId = typeof raw.heldItemId === 'string' ? raw.heldItemId : null
        const avatarChanged =
          Boolean(existing) && JSON.stringify(existing?.avatar) !== JSON.stringify(avatar)

        remotePlayersMap.set(identity, {
          identity,
          x: raw.x,
          y: raw.y,
          z: raw.z,
          rotationY: raw.r,
          isMoving: Boolean(raw.m),
          name,
          emote,
          avatar,
          chatText: existing?.chatText ?? '',
          chatTimestamp: existing?.chatTimestamp ?? 0,
          currentSeatId,
          ridingId,
          occupiedSlotId,
          occupiedAt,
          isHoldingRod,
          isFishing,
          heldItemId,
          lastSeen: Date.now(),
        })

        // Race-condition tie-breaker: if another player claims the exact same slot we hold
        // and they entered earlier (or same timestamp with lexicographically smaller identity), eject us
        const mySlot =
          localPlayerState.occupiedSlotId ??
          localPlayerState.currentSeatId ??
          localPlayerState.ridingId ??
          null
        if (occupiedSlotId && mySlot && occupiedSlotId === mySlot) {
          const remoteTs = occupiedAt ?? 0
          const myTs = localPlayerState.occupiedAt ?? Infinity
          const myId = room.localParticipant.identity
          const remoteWins = remoteTs < myTs || (remoteTs === myTs && identity < myId)
          if (remoteWins) {
            clearLocalOccupancy()
            setPendingSeatTarget(null)
            setLocalEmote('idle')
            showOccupancyNotice('มีคนนั่งอยู่')
          }
        }

        if (!existing) {
          notifyRosterListeners()
        } else if (existing.name !== name || avatarChanged) {
          notifyRemoteChatListeners(identity)
        }
      } catch {
        // Ignore invalid packets
      }
    }

    const applyAllRemoteVoiceVolumes = () => {
      const ctx = voiceAudioCtx
      room.remoteParticipants.forEach((participant) => {
        const state = remotePlayersMap.get(participant.identity)
        let proximityFactor = 1
        if (state) {
          const rx = state.x - localPlayerState.x
          const ry = state.y - localPlayerState.y
          const rz = state.z - localPlayerState.z
          const dist = Math.sqrt(rx * rx + ry * ry + rz * rz)
          proximityFactor = calcProximityVolume(dist)
        }
        const finalGain = calcFinalVoiceGain(proximityFactor)

        participant.audioTrackPublications.forEach((pub) => {
          if (!pub.track || pub.track.kind !== Track.Kind.Audio || !(pub.track instanceof RemoteAudioTrack)) {
            return
          }
          const trackKey = pub.trackSid || `${participant.identity}:${pub.track.mediaStreamTrack?.id ?? 'audio'}`
          if (pub.isMuted) {
            const existing = voiceGainNodes.get(trackKey)
            if (existing && ctx) {
              existing.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04)
            }
            return
          }

          const node = ensureVoiceNode(trackKey, pub.track)
          if (node && voiceAudioCtx) {
            // Keep HTMLAudioElement muted so only GainNode outputs audio
            for (const el of pub.track.attachedElements) {
              if (!el.muted) el.muted = true
            }
            node.gain.gain.setTargetAtTime(finalGain, voiceAudioCtx.currentTime, 0.04)
          } else {
            // Fallback when Web Audio API is unavailable
            pub.track.setVolume(finalGain)
          }
        })
      })
    }

    const handleTrackSubscribed = (
      track: RemoteTrack,
      pub: RemoteTrackPublication,
      participant: RemoteParticipant,
    ) => {
      if (track.kind === Track.Kind.Audio && track instanceof RemoteAudioTrack) {
        const trackKey = pub.trackSid || `${participant.identity}:${track.mediaStreamTrack?.id ?? 'audio'}`
        ensureVoiceNode(trackKey, track)
        applyAllRemoteVoiceVolumes()
      }
    }

    const handleTrackUnsubscribed = (
      track: RemoteTrack,
      pub: RemoteTrackPublication,
      participant: RemoteParticipant,
    ) => {
      if (track.kind === Track.Kind.Audio) {
        const trackKey = pub.trackSid || `${participant.identity}:${track.mediaStreamTrack?.id ?? 'audio'}`
        detachVoiceNode(trackKey)
      }
    }

    const handleTrackMuted = (pub: { trackSid?: string; kind?: Track.Kind }) => {
      if (pub.kind === Track.Kind.Audio && pub.trackSid) {
        detachVoiceNode(pub.trackSid)
      }
    }

    const handleTrackUnmuted = (pub: { trackSid?: string; kind?: Track.Kind; track?: unknown }) => {
      if (pub.kind === Track.Kind.Audio && pub.track instanceof RemoteAudioTrack && pub.trackSid) {
        ensureVoiceNode(pub.trackSid, pub.track)
        applyAllRemoteVoiceVolumes()
      }
    }

    const handleParticipantDisconnected = (participant: RemoteParticipant) => {
      participant.audioTrackPublications.forEach((pub) => {
        if (pub.trackSid) detachVoiceNode(pub.trackSid)
      })
      if (remotePlayersMap.delete(participant.identity)) {
        notifyRosterListeners()
      }
    }

    const onUserGesture = () => {
      resumeVoiceAudioContext()
      applyAllRemoteVoiceVolumes()
    }

    const onVisibilityChange = () => {
      if (!document.hidden) {
        resumeVoiceAudioContext()
        applyAllRemoteVoiceVolumes()
      }
    }

    room.on(RoomEvent.DataReceived, handleDataReceived)
    room.on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected)
    room.on(RoomEvent.TrackSubscribed, handleTrackSubscribed)
    room.on(RoomEvent.TrackUnsubscribed, handleTrackUnsubscribed)
    room.on(RoomEvent.TrackMuted, handleTrackMuted)
    room.on(RoomEvent.TrackUnmuted, handleTrackUnmuted)

    window.addEventListener('pointerdown', onUserGesture, { passive: true })
    window.addEventListener('touchstart', onUserGesture, { passive: true })
    window.addEventListener('click', onUserGesture, { passive: true })
    window.addEventListener('keydown', onUserGesture)
    document.addEventListener('visibilitychange', onVisibilityChange)

    // Immediately react when user adjusts voice volume/mute in Settings
    const unsubSettings = subscribeAppSettings(() => {
      applyAllRemoteVoiceVolumes()
    })

    // Attach any already-subscribed remote audio tracks on room mount
    applyAllRemoteVoiceVolumes()

    const timerId = window.setInterval(() => {
      const now = Date.now()
      const dx = localPlayerState.x - lastSentX
      const dy = localPlayerState.y - lastSentY
      const dz = localPlayerState.z - lastSentZ
      const dr = localPlayerState.rotationY - lastSentR
      const avatarJson = JSON.stringify(localPlayerState.avatar)
      const seatId = localPlayerState.currentSeatId ?? null
      const ridingId = localPlayerState.ridingId ?? null
      const occupiedSlotId = localPlayerState.occupiedSlotId ?? seatId ?? ridingId ?? null
      const occupiedAt = occupiedSlotId ? (localPlayerState.occupiedAt ?? now) : null
      const isHoldingRod = Boolean(localPlayerState.isHoldingRod)
      const isFishing = Boolean(localPlayerState.isFishing)
      const heldItemId = localPlayerState.heldItemId ?? null
      const changed =
        Math.abs(dx) > 0.015 ||
        Math.abs(dy) > 0.015 ||
        Math.abs(dz) > 0.015 ||
        Math.abs(dr) > 0.02 ||
        localPlayerState.isMoving !== lastSentMoving ||
        localPlayerState.name !== lastSentName ||
        localPlayerState.emote !== lastSentEmote ||
        avatarJson !== lastSentAvatarJson ||
        occupiedSlotId !== lastSentSlotId ||
        occupiedAt !== lastSentOccupiedAt ||
        isHoldingRod !== lastSentHoldingRod ||
        isFishing !== lastSentFishing ||
        heldItemId !== lastSentHeldItemId

      if (changed || now - lastSentAt > HEARTBEAT_MS) {
        const packet: PositionPacket = {
          type: 'pos',
          x: Math.round(localPlayerState.x * 100) / 100,
          y: Math.round(localPlayerState.y * 100) / 100,
          z: Math.round(localPlayerState.z * 100) / 100,
          r: Math.round(localPlayerState.rotationY * 100) / 100,
          m: localPlayerState.isMoving,
          n: localPlayerState.name,
          e: localPlayerState.emote,
          a: localPlayerState.avatar,
          currentSeatId: seatId,
          ridingId,
          occupiedSlotId,
          occupiedAt,
          isHoldingRod,
          isFishing,
          heldItemId,
        }
        const bytes = encoder.encode(JSON.stringify(packet))
        room.localParticipant.publishData(bytes, { reliable: false }).catch(() => {})

        lastSentX = localPlayerState.x
        lastSentY = localPlayerState.y
        lastSentZ = localPlayerState.z
        lastSentR = localPlayerState.rotationY
        lastSentMoving = localPlayerState.isMoving
        lastSentName = localPlayerState.name
        lastSentEmote = localPlayerState.emote
        lastSentAvatarJson = avatarJson
        lastSentSlotId = occupiedSlotId
        lastSentOccupiedAt = occupiedAt
        lastSentHoldingRod = isHoldingRod
        lastSentFishing = isFishing
        lastSentHeldItemId = heldItemId
        lastSentAt = now
      }

      // Apply proximity + Settings voice volume to every remote participant's audio track via Web Audio GainNode
      applyAllRemoteVoiceVolumes()
    }, SYNC_INTERVAL_MS)

    return () => {
      sendChatFn = null
      sendBoardGameFn = null
      sendGiftGiveFn = null
      unsubSettings()
      window.clearInterval(timerId)
      window.removeEventListener('pointerdown', onUserGesture)
      window.removeEventListener('touchstart', onUserGesture)
      window.removeEventListener('click', onUserGesture)
      window.removeEventListener('keydown', onUserGesture)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      room.off(RoomEvent.DataReceived, handleDataReceived)
      room.off(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected)
      room.off(RoomEvent.TrackSubscribed, handleTrackSubscribed)
      room.off(RoomEvent.TrackUnsubscribed, handleTrackUnsubscribed)
      room.off(RoomEvent.TrackMuted, handleTrackMuted)
      room.off(RoomEvent.TrackUnmuted, handleTrackUnmuted)
      detachAllVoiceNodes()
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
