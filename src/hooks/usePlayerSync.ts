import { useEffect, useState } from 'react'
import { useMaybeRoomContext } from '@livekit/components-react'
import { ConnectionState, RemoteAudioTrack, RoomEvent, Track } from 'livekit-client'
import type * as THREE from 'three'
import { appSettings, subscribeAppSettings } from './useAppSettings'
import { economyState, subscribeEconomy } from './useGameEconomy'

export type PlayerEmote =
  | 'idle'
  | 'wave'
  | 'dance'
  | 'dance2'
  | 'sit'
  | 'sleep'
  | 'cheer'
  | 'love'
export type HoldingRole = 'leader' | 'follower'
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

export const AVATAR_STORAGE_KEY = 'kukps_avatar_config'
export const BIO_STORAGE_KEY = 'kukps_bio'
export const ONLINE_SECONDS_STORAGE_KEY = 'kukps_online_seconds'
export const MAX_BIO_LENGTH = 100
export const HAND_HOLD_INTERACT_RANGE = 7.5
export const HAND_HOLD_REQUEST_TTL_MS = 12000

export function sanitizeBio(raw: string): string {
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, MAX_BIO_LENGTH)
}

export function loadLocalBio(): string {
  try {
    const raw = window.localStorage.getItem(BIO_STORAGE_KEY)
    return raw ? sanitizeBio(raw) : ''
  } catch {
    return ''
  }
}

export function saveLocalBio(bio: string): void {
  try {
    window.localStorage.setItem(BIO_STORAGE_KEY, sanitizeBio(bio))
  } catch {
    // Ignore storage errors
  }
}

export function loadOnlineSeconds(): number {
  try {
    const raw = window.localStorage.getItem(ONLINE_SECONDS_STORAGE_KEY)
    if (!raw) return 0
    const n = Number(raw)
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0
  } catch {
    return 0
  }
}

export function saveOnlineSeconds(seconds: number): void {
  try {
    window.localStorage.setItem(ONLINE_SECONDS_STORAGE_KEY, String(Math.max(0, Math.floor(seconds))))
  } catch {
    // Ignore storage errors
  }
}

const VALID_HAIR_STYLES = new Set<HairStyle>([
  'short',
  'bob',
  'long',
  'ponytail',
  'twintails',
  'bun',
  'spiky',
  'bald',
])
const VALID_HAT_STYLES = new Set<HatStyle>(['none', 'cap', 'beanie', 'bucket', 'bow', 'crown'])
const VALID_GLASSES_STYLES = new Set<GlassesStyle>(['none', 'round', 'sunglasses', 'square'])
const VALID_SHIRT_STYLES = new Set<ShirtStyle>(['uniform', 'tshirt', 'hoodie'])
const VALID_BOTTOM_STYLES = new Set<BottomStyle>(['pants', 'shorts', 'skirt'])

export function normalizeAvatar(raw?: Partial<AvatarConfig> | null): AvatarConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_AVATAR }
  return {
    skin: typeof raw.skin === 'string' && raw.skin ? raw.skin : DEFAULT_AVATAR.skin,
    hairColor:
      typeof raw.hairColor === 'string' && raw.hairColor ? raw.hairColor : DEFAULT_AVATAR.hairColor,
    hairStyle:
      typeof raw.hairStyle === 'string' && VALID_HAIR_STYLES.has(raw.hairStyle as HairStyle)
        ? (raw.hairStyle as HairStyle)
        : DEFAULT_AVATAR.hairStyle,
    shirt: typeof raw.shirt === 'string' && raw.shirt ? raw.shirt : DEFAULT_AVATAR.shirt,
    shirtStyle:
      typeof raw.shirtStyle === 'string' && VALID_SHIRT_STYLES.has(raw.shirtStyle as ShirtStyle)
        ? (raw.shirtStyle as ShirtStyle)
        : DEFAULT_AVATAR.shirtStyle,
    showTie: typeof raw.showTie === 'boolean' ? raw.showTie : DEFAULT_AVATAR.showTie,
    tieColor:
      typeof raw.tieColor === 'string' && raw.tieColor ? raw.tieColor : DEFAULT_AVATAR.tieColor,
    pants: typeof raw.pants === 'string' && raw.pants ? raw.pants : DEFAULT_AVATAR.pants,
    bottomStyle:
      typeof raw.bottomStyle === 'string' && VALID_BOTTOM_STYLES.has(raw.bottomStyle as BottomStyle)
        ? (raw.bottomStyle as BottomStyle)
        : DEFAULT_AVATAR.bottomStyle,
    shoes: typeof raw.shoes === 'string' && raw.shoes ? raw.shoes : DEFAULT_AVATAR.shoes,
    bag: typeof raw.bag === 'string' && raw.bag ? raw.bag : DEFAULT_AVATAR.bag,
    hat:
      typeof raw.hat === 'string' && VALID_HAT_STYLES.has(raw.hat as HatStyle)
        ? (raw.hat as HatStyle)
        : DEFAULT_AVATAR.hat,
    hatColor:
      typeof raw.hatColor === 'string' && raw.hatColor ? raw.hatColor : DEFAULT_AVATAR.hatColor,
    glasses:
      typeof raw.glasses === 'string' && VALID_GLASSES_STYLES.has(raw.glasses as GlassesStyle)
        ? (raw.glasses as GlassesStyle)
        : DEFAULT_AVATAR.glasses,
  }
}

export function isSameAvatar(a: AvatarConfig, b: AvatarConfig): boolean {
  return (
    a.skin === b.skin &&
    a.hairColor === b.hairColor &&
    a.hairStyle === b.hairStyle &&
    a.shirt === b.shirt &&
    a.shirtStyle === b.shirtStyle &&
    a.showTie === b.showTie &&
    a.tieColor === b.tieColor &&
    a.pants === b.pants &&
    a.bottomStyle === b.bottomStyle &&
    a.shoes === b.shoes &&
    a.bag === b.bag &&
    a.hat === b.hat &&
    a.hatColor === b.hatColor &&
    a.glasses === b.glasses
  )
}

export function loadAvatarConfig(): AvatarConfig {
  try {
    const raw = window.localStorage.getItem(AVATAR_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_AVATAR }
    const parsed = JSON.parse(raw) as Partial<AvatarConfig>
    return normalizeAvatar(parsed)
  } catch {
    return { ...DEFAULT_AVATAR }
  }
}

export function saveAvatarConfig(config: AvatarConfig): void {
  try {
    // Only persist pure AvatarConfig fields (never transient transform/emote/seat/held state)
    const clean = normalizeAvatar(config)
    window.localStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(clean))
  } catch {
    // Ignore storage errors (private browsing / quota exceeded)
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
  showOffAt?: number | null
  money?: number
  onlineSeconds?: number
  bio?: string
  holdingWithId?: string | null
  holdingRole?: HoldingRole | null
}

export interface RemotePlayerState extends LocalPlayerTransform {
  identity: string
  lastSeen: number
  vx?: number
  vz?: number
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
  showOffAt?: number | null
  money?: number
  onlineSeconds?: number
  bio?: string
  holdingWithId?: string | null
  holdingRole?: HoldingRole | null
}

export interface HandHoldRequestPacket {
  type: 'hand_hold_request'
  reqId: string
  fromId: string
  fromName: string
  toId: string
  ts: number
}

export interface HandHoldAcceptPacket {
  type: 'hand_hold_accept'
  reqId: string
  leaderId: string
  followerId: string
}

export interface HandHoldRejectPacket {
  type: 'hand_hold_reject'
  reqId: string
  fromId: string
  toId: string
}

export interface HandHoldStopPacket {
  type: 'hand_hold_stop'
  fromId: string
  peerId: string
}

export interface IncomingHandHoldRequest {
  reqId: string
  fromId: string
  fromName: string
  ts: number
}

interface ChatPacket {
  type: 'chat'
  id: string
  text: string
  timestamp: number
  msgId?: string
  senderName?: string
}

export interface ChatLogMessage {
  id: string
  senderId: string
  senderName: string
  text: string
  timestamp: number
  isSelf: boolean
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
const AVATAR_HEARTBEAT_MS = 3000
const PROFILE_SYNC_DEBOUNCE_MS = 1500
const ONLINE_SYNC_INTERVAL_MS = 35000
const ONLINE_SAVE_INTERVAL_MS = 15000
const PROXIMITY_MIN_DIST = 3
const PROXIMITY_MAX_DIST = 18

// Lead-follow hand-holding offsets computed from AvatarMesh geometry
// (torso width 0.74–0.78, depth 0.44–0.48, shoulder ±0.50, arm length 0.54):
// Follower stands diagonally behind & to Leader's +X side so torsos never clip
// while Leader's right arm reaches back and Follower's left arm reaches forward to clasp hands.
export const HAND_HOLD_SIDE_OFFSET = 0.58
export const HAND_HOLD_BACK_OFFSET = 0.54
export const HAND_HOLD_INWARD_YAW = 0.14 // ~8 deg gentle turn toward Leader

export interface SmoothedPlayerTransform {
  x: number
  y: number
  z: number
  rotationY: number
  speed: number
}

// Shared mutable smoothed transforms updated every frame (no useFrame priority > 0)
export const smoothedPlayerTransforms = new Map<string, SmoothedPlayerTransform>()

// Live Three.js root Group refs for remote players so Follower's single useFrame
// can update Leader + Follower + Camera in one deterministic order (zero 1-frame lag).
export const remotePlayerGroupsMap = new Map<string, THREE.Group>()

export const heldLeaderPoseRef = {
  id: '',
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  speed: 0,
  initialized: false,
}

export function getHandHoldFollowerPos(
  leaderX: number,
  leaderY: number,
  leaderZ: number,
  leaderYaw: number,
): { x: number; y: number; z: number; rotationY: number } {
  // Avatar forward is (+sin(yaw), 0, +cos(yaw)); local +X (rightArm side) is (+cos(yaw), 0, -sin(yaw))
  const fwdX = Math.sin(leaderYaw)
  const fwdZ = Math.cos(leaderYaw)
  const rightX = Math.cos(leaderYaw)
  const rightZ = -Math.sin(leaderYaw)
  return {
    x: leaderX + rightX * HAND_HOLD_SIDE_OFFSET - fwdX * HAND_HOLD_BACK_OFFSET,
    y: leaderY,
    z: leaderZ + rightZ * HAND_HOLD_SIDE_OFFSET - fwdZ * HAND_HOLD_BACK_OFFSET,
    rotationY: leaderYaw + HAND_HOLD_INWARD_YAW,
  }
}

let localAvatarVersion = 1
let localProfileVersion = 1

// Accurate cross-session online time tracking (baseSeconds + wall-clock elapsed)
const onlineBaseSeconds = loadOnlineSeconds()
const onlineSessionStartMs = Date.now()

export function getLiveOnlineSeconds(): number {
  const elapsed = Math.max(0, Math.floor((Date.now() - onlineSessionStartMs) / 1000))
  return onlineBaseSeconds + elapsed
}

export function persistOnlineSecondsNow(): number {
  const current = Math.max(loadOnlineSeconds(), getLiveOnlineSeconds())
  localPlayerState.onlineSeconds = current
  saveOnlineSeconds(current)
  return current
}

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
  avatar: loadAvatarConfig(),
  chatText: '',
  chatTimestamp: 0,
  currentSeatId: null,
  ridingId: null,
  occupiedSlotId: null,
  occupiedAt: null,
  isHoldingRod: false,
  isFishing: false,
  heldItemId: null,
  showOffAt: null,
  money: economyState.money,
  onlineSeconds: onlineBaseSeconds,
  bio: loadLocalBio(),
  holdingWithId: null,
  holdingRole: null,
}

export const SHOW_OFF_DURATION_MS = 2500

export let localPlayerIdentity = ''

export const SEAT_INTERACT_RANGE = 3.0
export const RIDE_INTERACT_RANGE = 4.2

let occupancyNoticeText: string | null = null
const occupancyNoticeListeners = new Set<(text: string | null) => void>()
let occupancyNoticeTimer: number | null = null

export function showOccupancyNotice(text = 'มีคนนั่งอยู่', durationMs = 2000) {
  occupancyNoticeText = text
  occupancyNoticeListeners.forEach((fn) => fn(text))
  if (occupancyNoticeTimer !== null) window.clearTimeout(occupancyNoticeTimer)
  occupancyNoticeTimer = window.setTimeout(() => {
    occupancyNoticeText = null
    occupancyNoticeTimer = null
    occupancyNoticeListeners.forEach((fn) => fn(null))
  }, durationMs)
}

export function isWithinInteractRange(
  targetX: number,
  targetZ: number,
  maxDistance: number,
): boolean {
  const dx = localPlayerState.x - targetX
  const dz = localPlayerState.z - targetZ
  return Math.hypot(dx, dz) <= maxDistance
}

export function requireWithinInteractRange(
  targetX: number,
  targetZ: number,
  maxDistance: number,
): boolean {
  return isWithinInteractRange(targetX, targetZ, maxDistance)
}

export function isLocalOccupied(): boolean {
  return Boolean(
    localPlayerState.occupiedSlotId ||
      localPlayerState.currentSeatId ||
      localPlayerState.ridingId ||
      localPlayerState.emote === 'sit',
  )
}

export function useLocalOccupied(): boolean {
  const [occupied, setOccupied] = useState<boolean>(() => isLocalOccupied())
  useEffect(() => {
    const sync = () => {
      const next = isLocalOccupied()
      setOccupied((prev) => (prev === next ? prev : next))
    }
    sync()
    return subscribeLocalUi(sync)
  }, [])
  return occupied
}

/**
 * Throttled XZ proximity check against localPlayerState (no setState in useFrame).
 * Re-renders only when the boolean result flips.
 */
export function useProximity(
  targetX: number,
  targetZ: number,
  maxDistance: number,
  intervalMs = 150,
): boolean {
  const [isNear, setIsNear] = useState<boolean>(() =>
    isWithinInteractRange(targetX, targetZ, maxDistance),
  )
  useEffect(() => {
    const check = () => {
      const next = isWithinInteractRange(targetX, targetZ, maxDistance)
      setIsNear((prev) => (prev === next ? prev : next))
    }
    check()
    const id = window.setInterval(check, intervalMs)
    return () => window.clearInterval(id)
  }, [targetX, targetZ, maxDistance, intervalMs])
  return isNear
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
  if (seatId && localPlayerState.holdingWithId) {
    stopHandHolding(true)
  }
  if (localPlayerState.currentSeatId === seatId && localPlayerState.occupiedSlotId === seatId) return
  localPlayerState.currentSeatId = seatId
  localPlayerState.occupiedSlotId = seatId
  localPlayerState.occupiedAt = seatId ? Date.now() : null
  if (seatId) localPlayerState.ridingId = null
  notifyLocalUiListeners()
}

export function setLocalRidingId(ridingId: string | null) {
  if (ridingId && localPlayerState.holdingWithId) {
    stopHandHolding(true)
  }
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
const chatHistoryListeners = new Set<Listener>()
const boardGameListeners = new Set<BoardGameListener>()
const giftGiveListeners = new Set<GiftGiveListener>()
const handHoldListeners = new Set<Listener>()
const profileSelectListeners = new Set<(id: string | null) => void>()

let selectedProfileId: string | null = null
let incomingHandHoldReq: IncomingHandHoldRequest | null = null
let incomingHandHoldTimer: number | null = null
let pendingOutgoingReq: { reqId: string; toId: string; ts: number } | null = null
const seenHandHoldReqIds = new Set<string>()

function notifyHandHoldListeners() {
  handHoldListeners.forEach((fn) => fn())
}

export function subscribeHandHold(listener: Listener): () => void {
  handHoldListeners.add(listener)
  return () => {
    handHoldListeners.delete(listener)
  }
}

export function getIncomingHandHoldRequest(): IncomingHandHoldRequest | null {
  if (incomingHandHoldReq && Date.now() - incomingHandHoldReq.ts > HAND_HOLD_REQUEST_TTL_MS) {
    incomingHandHoldReq = null
  }
  return incomingHandHoldReq
}

export function getSelectedProfileId(): string | null {
  return selectedProfileId
}

export function setSelectedProfileId(id: string | null) {
  if (selectedProfileId === id) return
  selectedProfileId = id
  profileSelectListeners.forEach((fn) => fn(id))
}

export function subscribeSelectedProfile(listener: (id: string | null) => void): () => void {
  profileSelectListeners.add(listener)
  return () => {
    profileSelectListeners.delete(listener)
  }
}

const CHAT_HISTORY_LIMIT = 100
let chatHistory: ChatLogMessage[] = []
const seenChatKeys = new Set<string>()

function appendChatMessage(msg: ChatLogMessage, dedupKey: string) {
  if (seenChatKeys.has(dedupKey)) return
  seenChatKeys.add(dedupKey)
  if (seenChatKeys.size > 400) {
    const first = seenChatKeys.values().next().value
    if (first) seenChatKeys.delete(first)
  }
  chatHistory = [...chatHistory, msg].slice(-CHAT_HISTORY_LIMIT)
  chatHistoryListeners.forEach((fn) => fn())
}

export function getChatHistory(): ChatLogMessage[] {
  return chatHistory
}

export function subscribeChatHistory(listener: Listener): () => void {
  chatHistoryListeners.add(listener)
  return () => {
    chatHistoryListeners.delete(listener)
  }
}

let sendChatFn: ((text: string, msgId: string, timestamp: number) => void) | null = null
let sendBoardGameFn: ((packet: BoardGamePacket) => void) | null = null
let sendGiftGiveFn: ((packet: GiftGivePacket) => Promise<boolean>) | null = null
let sendHandHoldFn:
  | ((
      packet:
        | HandHoldRequestPacket
        | HandHoldAcceptPacket
        | HandHoldRejectPacket
        | HandHoldStopPacket,
    ) => void)
  | null = null
let flushPosNowFn: (() => void) | null = null
let getLiveIdentityFn: (() => string) | null = null

function clearIncomingHandHoldReq() {
  if (incomingHandHoldTimer !== null) {
    window.clearTimeout(incomingHandHoldTimer)
    incomingHandHoldTimer = null
  }
  if (incomingHandHoldReq) {
    incomingHandHoldReq = null
    notifyHandHoldListeners()
  }
}

export function stopHandHolding(broadcast = true) {
  const peerId = localPlayerState.holdingWithId ?? null
  if (!peerId && !localPlayerState.holdingRole) return
  localPlayerState.holdingWithId = null
  localPlayerState.holdingRole = null
  pendingOutgoingReq = null
  if (broadcast && peerId) {
    const fromId = getLocalIdentity()
    if (fromId) {
      sendHandHoldFn?.({
        type: 'hand_hold_stop',
        fromId,
        peerId,
      })
    }
  }
  notifyLocalUiListeners()
  notifyHandHoldListeners()
  flushLocalStateNow()
}

export function sendHandHoldRequest(toId: string): boolean {
  const fromId = getLocalIdentity()
  if (!fromId || !toId || fromId === toId) return false
  if (isLocalOccupied() || localPlayerState.holdingWithId) return false
  const target = remotePlayersMap.get(toId)
  if (!target) return false
  if (target.holdingWithId || target.occupiedSlotId || target.currentSeatId || target.ridingId) {
    return false
  }
  if (!isWithinInteractRange(target.x, target.z, HAND_HOLD_INTERACT_RANGE)) return false
  const now = Date.now()
  if (pendingOutgoingReq && pendingOutgoingReq.toId === toId && now - pendingOutgoingReq.ts < 4000) {
    return false
  }
  const reqId = `hh-${fromId}-${now}-${Math.random().toString(36).slice(2, 6)}`
  pendingOutgoingReq = { reqId, toId, ts: now }
  sendHandHoldFn?.({
    type: 'hand_hold_request',
    reqId,
    fromId,
    fromName: localPlayerState.name || 'ผู้เล่น',
    toId,
    ts: now,
  })
  return true
}

export function acceptHandHoldRequest() {
  const req = getIncomingHandHoldRequest()
  if (!req) {
    clearIncomingHandHoldReq()
    return
  }
  const myId = getLocalIdentity()
  clearIncomingHandHoldReq()
  if (!myId || isLocalOccupied() || localPlayerState.holdingWithId) {
    if (myId) {
      sendHandHoldFn?.({
        type: 'hand_hold_reject',
        reqId: req.reqId,
        fromId: myId,
        toId: req.fromId,
      })
    }
    return
  }
  const peer = remotePlayersMap.get(req.fromId)
  if (!peer || peer.holdingWithId || peer.occupiedSlotId || peer.currentSeatId || peer.ridingId) {
    return
  }
  // Requester becomes leader, accepter becomes follower (walking beside leader)
  localPlayerState.holdingWithId = req.fromId
  localPlayerState.holdingRole = 'follower'
  sendHandHoldFn?.({
    type: 'hand_hold_accept',
    reqId: req.reqId,
    leaderId: req.fromId,
    followerId: myId,
  })
  notifyLocalUiListeners()
  notifyHandHoldListeners()
  flushLocalStateNow()
}

export function rejectHandHoldRequest() {
  const req = getIncomingHandHoldRequest()
  const myId = getLocalIdentity()
  clearIncomingHandHoldReq()
  if (req && myId) {
    sendHandHoldFn?.({
      type: 'hand_hold_reject',
      reqId: req.reqId,
      fromId: myId,
      toId: req.fromId,
    })
  }
}

export function setLocalBio(rawBio: string) {
  const cleaned = sanitizeBio(rawBio)
  if ((localPlayerState.bio ?? '') === cleaned) return
  localPlayerState.bio = cleaned
  localProfileVersion += 1
  saveLocalBio(cleaned)
  notifyLocalUiListeners()
}

export function getLocalOnlineSeconds(): number {
  return getLiveOnlineSeconds()
}

export function getLocalIdentity(): string {
  return getLiveIdentityFn?.() || localPlayerIdentity
}

export function flushLocalStateNow() {
  flushPosNowFn?.()
}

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

export async function sendGiftGivePacket(
  packet: Omit<GiftGivePacket, 'type' | 'sentAt' | 'fromId' | 'fromName'>,
): Promise<boolean> {
  if (!sendGiftGiveFn) return false
  const fromId = getLocalIdentity()
  if (!fromId) return false
  const full: GiftGivePacket = {
    type: 'gift_give',
    ...packet,
    fromId,
    fromName: localPlayerState.name || 'ผู้เล่น',
    sentAt: Date.now(),
  }
  return sendGiftGiveFn(full)
}

export function setLocalHeldItemId(itemId: string | null) {
  const changed = localPlayerState.heldItemId !== itemId
  localPlayerState.heldItemId = itemId
  if (itemId) {
    localPlayerState.isHoldingRod = false
    localPlayerState.isFishing = false
  } else {
    localPlayerState.showOffAt = null
  }
  if (changed) {
    notifyLocalUiListeners()
    flushLocalStateNow()
  }
}

export function triggerLocalShowOff() {
  if (!localPlayerState.heldItemId) return
  localPlayerState.showOffAt = Date.now()
  notifyLocalUiListeners()
  flushLocalStateNow()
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
  const next = normalizeAvatar({ ...localPlayerState.avatar, ...partial })
  if (isSameAvatar(localPlayerState.avatar, next)) return
  localPlayerState.avatar = next
  localAvatarVersion += 1
  saveAvatarConfig(localPlayerState.avatar)
  notifyLocalUiListeners()
  flushLocalStateNow()
}

export function sendLocalChat(text: string) {
  const cleaned = text.trim()
  if (!cleaned) return
  const timestamp = Date.now()
  const myId = getLocalIdentity() || 'local'
  const msgId = `${myId}-${timestamp}-${Math.random().toString(36).slice(2, 7)}`
  localPlayerState.chatText = cleaned
  localPlayerState.chatTimestamp = timestamp
  appendChatMessage(
    {
      id: msgId,
      senderId: myId,
      senderName: localPlayerState.name || 'ผู้เล่น',
      text: cleaned,
      timestamp,
      isSelf: true,
    },
    msgId,
  )
  notifyLocalUiListeners()
  sendChatFn?.(cleaned, msgId, timestamp)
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

function isValidEmote(value: unknown): value is PlayerEmote {
  return (
    value === 'idle' ||
    value === 'wave' ||
    value === 'dance' ||
    value === 'dance2' ||
    value === 'sit' ||
    value === 'sleep' ||
    value === 'cheer' ||
    value === 'love'
  )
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
    const syncIdentity = () => {
      if (room.localParticipant?.identity) {
        localPlayerIdentity = room.localParticipant.identity
      }
    }
    syncIdentity()
    getLiveIdentityFn = () => {
      syncIdentity()
      return room.localParticipant?.identity || localPlayerIdentity
    }

    let lastSentX = NaN
    let lastSentY = NaN
    let lastSentZ = NaN
    let lastSentR = NaN
    let lastSentMoving = false
    let lastSentName = ''
    let lastSentEmote: PlayerEmote = 'idle'
    let lastSentAvatarVersion = -1
    let lastSentAvatarAt = 0
    let lastSentProfileVersion = -1
    let lastSentProfileAt = 0
    let lastSentOnlineAt = 0
    let lastSentHoldingWithId: string | null = null
    let lastSentHoldingRole: HoldingRole | null = null
    let lastSentSlotId: string | null = null
    let lastSentOccupiedAt: number | null = null
    let lastSentHoldingRod = false
    let lastSentFishing = false
    let lastSentHeldItemId: string | null = null
    let lastSentShowOffAt: number | null = null
    let lastSentAt = 0

    // Keep local money mirrored into localPlayerState without spamming packets
    localPlayerState.money = economyState.money
    const unsubEconomy = subscribeEconomy(() => {
      if (localPlayerState.money !== economyState.money) {
        localPlayerState.money = economyState.money
        localProfileVersion += 1
      }
    })

    // Persist accumulated online seconds every ~15s and immediately on hidden/pagehide (iOS Safari safe)
    localPlayerState.onlineSeconds = getLiveOnlineSeconds()
    const onlineSaveId = window.setInterval(() => {
      persistOnlineSecondsNow()
    }, ONLINE_SAVE_INTERVAL_MS)

    const onVisibilitySave = () => {
      if (document.visibilityState === 'hidden') {
        persistOnlineSecondsNow()
      }
    }
    const onPageHideSave = () => {
      persistOnlineSecondsNow()
    }
    document.addEventListener('visibilitychange', onVisibilitySave)
    window.addEventListener('pagehide', onPageHideSave)

    sendChatFn = (text: string, msgId: string, timestamp: number) => {
      const packet: ChatPacket = {
        type: 'chat',
        id: room.localParticipant.identity,
        text,
        timestamp,
        msgId,
        senderName: localPlayerState.name || 'ผู้เล่น',
      }
      const bytes = encoder.encode(JSON.stringify(packet))
      room.localParticipant.publishData(bytes, { reliable: true }).catch(() => {})
    }

    sendBoardGameFn = (packet: BoardGamePacket) => {
      const bytes = encoder.encode(JSON.stringify(packet))
      room.localParticipant.publishData(bytes, { reliable: true }).catch(() => {})
    }

    sendGiftGiveFn = async (packet: GiftGivePacket): Promise<boolean> => {
      if (room.state !== ConnectionState.Connected) return false
      try {
        const bytes = encoder.encode(JSON.stringify(packet))
        await room.localParticipant.publishData(bytes, { reliable: true })
        return true
      } catch {
        return false
      }
    }

    sendHandHoldFn = (packet) => {
      if (room.state !== ConnectionState.Connected) return
      const bytes = encoder.encode(JSON.stringify(packet))
      room.localParticipant.publishData(bytes, { reliable: true }).catch(() => {})
    }

    const publishPosNow = (force = false) => {
      syncIdentity()
      if (room.state !== ConnectionState.Connected) return
      const now = Date.now()
      const dx = localPlayerState.x - lastSentX
      const dy = localPlayerState.y - lastSentY
      const dz = localPlayerState.z - lastSentZ
      const dr = localPlayerState.rotationY - lastSentR
      const avatarChanged = localAvatarVersion !== lastSentAvatarVersion
      const profileDirty = localProfileVersion !== lastSentProfileVersion
      const profileDue =
        force || (profileDirty && now - lastSentProfileAt >= PROFILE_SYNC_DEBOUNCE_MS)
      const onlineDue = force || now - lastSentOnlineAt >= ONLINE_SYNC_INTERVAL_MS
      const holdingWithId = localPlayerState.holdingWithId ?? null
      const holdingRole = localPlayerState.holdingRole ?? null
      const holdingChanged =
        holdingWithId !== lastSentHoldingWithId || holdingRole !== lastSentHoldingRole
      const seatId = localPlayerState.currentSeatId ?? null
      const ridingId = localPlayerState.ridingId ?? null
      const occupiedSlotId = localPlayerState.occupiedSlotId ?? seatId ?? ridingId ?? null
      const occupiedAt = occupiedSlotId ? (localPlayerState.occupiedAt ?? now) : null
      const isHoldingRod = Boolean(localPlayerState.isHoldingRod)
      const isFishing = Boolean(localPlayerState.isFishing)
      const heldItemId = localPlayerState.heldItemId ?? null
      const showOffAt = localPlayerState.showOffAt ?? null
      const isFollowerLocked =
        Boolean(holdingWithId) && holdingRole === 'follower'
      const posMoved =
        !isFollowerLocked &&
        (Math.abs(dx) > 0.015 ||
          Math.abs(dy) > 0.015 ||
          Math.abs(dz) > 0.015 ||
          Math.abs(dr) > 0.02)
      const changed =
        force ||
        avatarChanged ||
        profileDue ||
        onlineDue ||
        holdingChanged ||
        posMoved ||
        localPlayerState.isMoving !== lastSentMoving ||
        localPlayerState.name !== lastSentName ||
        localPlayerState.emote !== lastSentEmote ||
        occupiedSlotId !== lastSentSlotId ||
        occupiedAt !== lastSentOccupiedAt ||
        isHoldingRod !== lastSentHoldingRod ||
        isFishing !== lastSentFishing ||
        heldItemId !== lastSentHeldItemId ||
        showOffAt !== lastSentShowOffAt

      if (changed || now - lastSentAt > HEARTBEAT_MS) {
        const includeAvatar =
          force || avatarChanged || now - lastSentAvatarAt >= AVATAR_HEARTBEAT_MS
        const includeProfile = force || profileDue
        const includeOnline = force || onlineDue
        const packet: PositionPacket = {
          type: 'pos',
          x: Math.round(localPlayerState.x * 100) / 100,
          y: Math.round(localPlayerState.y * 100) / 100,
          z: Math.round(localPlayerState.z * 100) / 100,
          r: Math.round(localPlayerState.rotationY * 100) / 100,
          m: localPlayerState.isMoving,
          n: localPlayerState.name,
          e: localPlayerState.emote,
          ...(includeAvatar ? { a: localPlayerState.avatar } : {}),
          ...(includeProfile
            ? {
                money: localPlayerState.money ?? economyState.money,
                bio: localPlayerState.bio ?? '',
              }
            : {}),
          ...(includeOnline
            ? { onlineSeconds: getLiveOnlineSeconds() }
            : {}),
          holdingWithId,
          holdingRole,
          currentSeatId: seatId,
          ridingId,
          occupiedSlotId,
          occupiedAt,
          isHoldingRod,
          isFishing,
          heldItemId,
          showOffAt,
        }
        const bytes = encoder.encode(JSON.stringify(packet))
        room.localParticipant
          .publishData(bytes, { reliable: force || avatarChanged || holdingChanged })
          .catch(() => {})

        lastSentX = localPlayerState.x
        lastSentY = localPlayerState.y
        lastSentZ = localPlayerState.z
        lastSentR = localPlayerState.rotationY
        lastSentMoving = localPlayerState.isMoving
        lastSentName = localPlayerState.name
        lastSentEmote = localPlayerState.emote
        if (includeAvatar) {
          lastSentAvatarVersion = localAvatarVersion
          lastSentAvatarAt = now
        }
        if (includeProfile) {
          lastSentProfileVersion = localProfileVersion
          lastSentProfileAt = now
        }
        if (includeOnline) {
          lastSentOnlineAt = now
        }
        lastSentHoldingWithId = holdingWithId
        lastSentHoldingRole = holdingRole
        lastSentSlotId = occupiedSlotId
        lastSentOccupiedAt = occupiedAt
        lastSentHoldingRod = isHoldingRod
        lastSentFishing = isFishing
        lastSentHeldItemId = heldItemId
        lastSentShowOffAt = showOffAt
        lastSentAt = now
      }
    }

    flushPosNowFn = () => publishPosNow(true)

    const handleDataReceived = (payload: Uint8Array, participant?: { identity: string }) => {
      syncIdentity()
      const identity = participant?.identity
      if (!identity || identity === room.localParticipant.identity) return

      try {
        const raw = JSON.parse(decoder.decode(payload)) as Partial<Omit<PositionPacket, 'type'>> &
          Partial<Omit<ChatPacket, 'type'>> &
          Partial<Omit<BoardGamePacket, 'type'>> &
          Partial<Omit<GiftGivePacket, 'type'>> &
          Partial<Omit<HandHoldRequestPacket, 'type'>> &
          Partial<Omit<HandHoldAcceptPacket, 'type'>> &
          Partial<Omit<HandHoldRejectPacket, 'type'>> &
          Partial<Omit<HandHoldStopPacket, 'type'>> & { type?: string }

        const myIdNow = room.localParticipant.identity

        if (
          raw.type === 'hand_hold_request' &&
          typeof raw.reqId === 'string' &&
          typeof raw.toId === 'string'
        ) {
          if (raw.toId !== myIdNow) return
          const reqTs = typeof raw.ts === 'number' ? raw.ts : Date.now()
          if (Date.now() - reqTs > HAND_HOLD_REQUEST_TTL_MS) return
          if (seenHandHoldReqIds.has(raw.reqId)) return
          seenHandHoldReqIds.add(raw.reqId)
          if (seenHandHoldReqIds.size > 200) {
            const first = seenHandHoldReqIds.values().next().value
            if (first) seenHandHoldReqIds.delete(first)
          }
          const fromId = typeof raw.fromId === 'string' ? raw.fromId : identity
          // Silently ignore if either side is already occupied or holding hands
          if (isLocalOccupied() || localPlayerState.holdingWithId) {
            sendHandHoldFn?.({
              type: 'hand_hold_reject',
              reqId: raw.reqId,
              fromId: myIdNow,
              toId: fromId,
            })
            return
          }
          const fromName =
            (typeof raw.fromName === 'string' && raw.fromName.trim()) ||
            remotePlayersMap.get(fromId)?.name ||
            fromId
          incomingHandHoldReq = { reqId: raw.reqId, fromId, fromName, ts: Date.now() }
          if (incomingHandHoldTimer !== null) window.clearTimeout(incomingHandHoldTimer)
          incomingHandHoldTimer = window.setTimeout(() => {
            incomingHandHoldTimer = null
            incomingHandHoldReq = null
            notifyHandHoldListeners()
          }, HAND_HOLD_REQUEST_TTL_MS)
          notifyHandHoldListeners()
          return
        }

        if (
          raw.type === 'hand_hold_accept' &&
          typeof raw.leaderId === 'string' &&
          typeof raw.followerId === 'string'
        ) {
          if (raw.leaderId === myIdNow) {
            if (isLocalOccupied() || localPlayerState.holdingWithId) {
              sendHandHoldFn?.({
                type: 'hand_hold_stop',
                fromId: myIdNow,
                peerId: raw.followerId,
              })
              return
            }
            localPlayerState.holdingWithId = raw.followerId
            localPlayerState.holdingRole = 'leader'
            pendingOutgoingReq = null
            notifyLocalUiListeners()
            notifyHandHoldListeners()
            flushLocalStateNow()
          }
          return
        }

        if (raw.type === 'hand_hold_reject' && typeof raw.toId === 'string') {
          if (raw.toId === myIdNow && pendingOutgoingReq?.reqId === raw.reqId) {
            pendingOutgoingReq = null
            notifyHandHoldListeners()
          }
          return
        }

        if (raw.type === 'hand_hold_stop') {
          const fromId = typeof raw.fromId === 'string' ? raw.fromId : identity
          if (localPlayerState.holdingWithId === fromId || raw.peerId === myIdNow) {
            if (localPlayerState.holdingWithId === fromId) {
              stopHandHolding(false)
            }
          }
          return
        }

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
          const cleaned = raw.text.trim()
          if (!cleaned) return
          const senderId = typeof raw.id === 'string' && raw.id ? raw.id : identity
          const existing = remotePlayersMap.get(senderId)
          const timestamp = typeof raw.timestamp === 'number' ? raw.timestamp : Date.now()
          const senderName =
            (typeof raw.senderName === 'string' && raw.senderName.trim()) ||
            existing?.name ||
            senderId
          if (existing) {
            existing.chatText = cleaned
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
              name: senderName,
              emote: 'idle',
              avatar: { ...DEFAULT_AVATAR },
              chatText: cleaned,
              chatTimestamp: timestamp,
              lastSeen: Date.now(),
            })
            notifyRosterListeners()
          }
          notifyRemoteChatListeners(senderId)

          // Append to session chat history with deduplication
          if (senderId !== room.localParticipant.identity) {
            const msgId =
              typeof raw.msgId === 'string' && raw.msgId
                ? raw.msgId
                : `${senderId}_${timestamp}_${cleaned}`
            appendChatMessage(
              {
                id: msgId,
                senderId,
                senderName,
                text: cleaned,
                timestamp,
                isSelf: false,
              },
              msgId,
            )
          }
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
        const showOffAt = typeof raw.showOffAt === 'number' ? raw.showOffAt : null
        const money =
          typeof raw.money === 'number' && Number.isFinite(raw.money)
            ? Math.max(0, Math.floor(raw.money))
            : existing?.money
        const onlineSeconds =
          typeof raw.onlineSeconds === 'number' && Number.isFinite(raw.onlineSeconds)
            ? Math.max(0, Math.floor(raw.onlineSeconds))
            : existing?.onlineSeconds
        const bio =
          typeof raw.bio === 'string' ? sanitizeBio(raw.bio) : existing?.bio
        const holdingWithId =
          raw.holdingWithId === null
            ? null
            : typeof raw.holdingWithId === 'string'
              ? raw.holdingWithId
              : existing?.holdingWithId ?? null
        const holdingRole: HoldingRole | null =
          raw.holdingRole === 'leader' || raw.holdingRole === 'follower'
            ? raw.holdingRole
            : raw.holdingRole === null
              ? null
              : existing?.holdingRole ?? null
        const avatarChanged = Boolean(existing && raw.a) && !isSameAvatar(existing!.avatar, avatar)

        const nowRecv = Date.now()
        let vx = 0
        let vz = 0
        if (existing && Boolean(raw.m)) {
          const dtSec = (nowRecv - existing.lastSeen) * 0.001
          if (dtSec > 0.02 && dtSec < 0.4) {
            const rawVx = (raw.x - existing.x) / dtSec
            const rawVz = (raw.z - existing.z) / dtSec
            const mag = Math.hypot(rawVx, rawVz)
            const maxSpeed = 11
            if (mag > maxSpeed) {
              vx = (rawVx / mag) * maxSpeed
              vz = (rawVz / mag) * maxSpeed
            } else {
              vx = rawVx
              vz = rawVz
            }
          }
        }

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
          showOffAt,
          money,
          onlineSeconds,
          bio,
          holdingWithId,
          holdingRole,
          lastSeen: nowRecv,
          vx,
          vz,
        })

        // Auto-release hand-holding if our partner sat/rode or stopped holding with us
        if (localPlayerState.holdingWithId === identity) {
          const peerOccupied = Boolean(occupiedSlotId || currentSeatId || ridingId)
          const peerStopped =
            raw.holdingWithId === null ||
            (typeof raw.holdingWithId === 'string' && raw.holdingWithId !== room.localParticipant.identity)
          if (peerOccupied || peerStopped) {
            stopHandHolding(false)
          }
        }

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
          if (pub.track && pub.track.kind === Track.Kind.Audio && pub.track instanceof RemoteAudioTrack) {
            // With webAudioMix: true in ROOM_OPTIONS, LiveKit routes setVolume() through its native Web Audio GainNode
            pub.track.setVolume(finalGain)
          }
        })
      })
    }

    const handleParticipantDisconnected = (participant: { identity: string }) => {
      smoothedPlayerTransforms.delete(participant.identity)
      remotePlayerGroupsMap.delete(participant.identity)
      if (heldLeaderPoseRef.id === participant.identity) {
        heldLeaderPoseRef.id = ''
        heldLeaderPoseRef.initialized = false
      }
      if (localPlayerState.holdingWithId === participant.identity) {
        stopHandHolding(false)
      }
      if (selectedProfileId === participant.identity) {
        setSelectedProfileId(null)
      }
      if (remotePlayersMap.delete(participant.identity)) {
        notifyRosterListeners()
      }
    }

    const handleConnected = () => {
      syncIdentity()
      publishPosNow(true)
    }

    const handleParticipantConnected = () => {
      publishPosNow(true)
    }

    room.on(RoomEvent.Connected, handleConnected)
    room.on(RoomEvent.ParticipantConnected, handleParticipantConnected)
    room.on(RoomEvent.DataReceived, handleDataReceived)
    room.on(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected)
    room.on(RoomEvent.TrackSubscribed, applyAllRemoteVoiceVolumes)

    // Immediately react when user adjusts voice volume/mute in Settings
    const unsubSettings = subscribeAppSettings(() => {
      applyAllRemoteVoiceVolumes()
    })

    applyAllRemoteVoiceVolumes()

    const timerId = window.setInterval(() => {
      publishPosNow(false)
      // Apply proximity + Settings voice volume to every remote participant's audio track via Web Audio GainNode
      applyAllRemoteVoiceVolumes()
    }, SYNC_INTERVAL_MS)

    return () => {
      sendChatFn = null
      sendBoardGameFn = null
      sendGiftGiveFn = null
      sendHandHoldFn = null
      flushPosNowFn = null
      getLiveIdentityFn = null
      unsubSettings()
      unsubEconomy()
      window.clearInterval(timerId)
      window.clearInterval(onlineSaveId)
      document.removeEventListener('visibilitychange', onVisibilitySave)
      window.removeEventListener('pagehide', onPageHideSave)
      persistOnlineSecondsNow()
      clearIncomingHandHoldReq()
      if (localPlayerState.holdingWithId) {
        localPlayerState.holdingWithId = null
        localPlayerState.holdingRole = null
      }
      room.off(RoomEvent.Connected, handleConnected)
      room.off(RoomEvent.ParticipantConnected, handleParticipantConnected)
      room.off(RoomEvent.DataReceived, handleDataReceived)
      room.off(RoomEvent.ParticipantDisconnected, handleParticipantDisconnected)
      room.off(RoomEvent.TrackSubscribed, applyAllRemoteVoiceVolumes)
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
