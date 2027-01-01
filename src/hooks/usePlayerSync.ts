import { useEffect, useState } from 'react'
import { useMaybeRoomContext } from '@livekit/components-react'
import { ConnectionState, RemoteAudioTrack, RoomEvent, Track } from 'livekit-client'
import type * as THREE from 'three'
import { appSettings, subscribeAppSettings } from './useAppSettings'
import {
  addSecretGiftToInventory,
  clearHeldItemOnly,
  economyState,
  sanitizeRodColor,
  setMoney,
  subscribeEconomy,
} from './useGameEconomy'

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
export const OWNER_HASH_STORAGE_KEY = 'kukps_owner_verified_hash'
export const MAX_BIO_LENGTH = 100
export const HAND_HOLD_INTERACT_RANGE = 7.5
export const HAND_HOLD_REQUEST_TTL_MS = 12000

const EXPECTED_OWNER_HASH = (
  (import.meta.env.VITE_OWNER_SECRET_HASH as string | undefined) ?? ''
)
  .trim()
  .toLowerCase()

function constantTimeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

// Compact pure-JS SHA-256 fallback so owner auth works even over HTTP LAN IP on mobile
function sha256PureJsHex(input: string): string {
  const bytes = new TextEncoder().encode(input)
  const bitLen = bytes.length * 8
  const withOne = bytes.length + 1
  const padLen = ((withOne + 8 + 63) & ~63)
  const buf = new Uint8Array(padLen)
  buf.set(bytes)
  buf[bytes.length] = 0x80
  const view = new DataView(buf.buffer)
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false)
  view.setUint32(padLen - 4, bitLen >>> 0, false)

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19
  const w = new Int32Array(64)

  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getInt32(off + i * 4, false)
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3)
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))
      const ch = (e & f) ^ (~e & g)
      const t1 = (h + S1 + ch + K[i] + w[i]) | 0
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const t2 = (S0 + maj) | 0
      h = g; g = f; f = e; e = (d + t1) | 0
      d = c; c = b; b = a; a = (t1 + t2) | 0
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0
    h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((n) => (n >>> 0).toString(16).padStart(8, '0'))
    .join('')
}

export async function sha256Hex(text: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
      const data = new TextEncoder().encode(text)
      const digest = await crypto.subtle.digest('SHA-256', data)
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    }
  } catch {
    // Fallback to pure-JS implementation below
  }
  return sha256PureJsHex(text)
}

export function loadInitialOwnerVerified(): boolean {
  if (!EXPECTED_OWNER_HASH) return false
  try {
    const stored = (window.localStorage.getItem(OWNER_HASH_STORAGE_KEY) ?? '').trim().toLowerCase()
    if (!stored) return false
    if (constantTimeEqual(stored, EXPECTED_OWNER_HASH)) return true
    // Env hash rotated on server — auto-clear stale stored hash
    window.localStorage.removeItem(OWNER_HASH_STORAGE_KEY)
    return false
  } catch {
    return false
  }
}

export type SecretItemId =
  | 'secret_elephant'
  | 'secret_baby_elephant'
  | 'secret_snowman'
  | 'secret_xmas_tree'
  | 'secret_giant_fish'
  | 'secret_phra_phirun'
  | 'secret_doraemon'
  | 'secret_chiikawa'

const SECRET_ITEM_ALIAS_MAP: Record<string, SecretItemId> = {
  elephant: 'secret_elephant',
  'baby-elephant': 'secret_baby_elephant',
  snowman: 'secret_snowman',
  'xmas-tree': 'secret_xmas_tree',
  'giant-fish': 'secret_giant_fish',
  'phra-phirun': 'secret_phra_phirun',
  phirun: 'secret_phra_phirun',
  doraemon: 'secret_doraemon',
  chiikawa: 'secret_chiikawa',
}

export function isSecretItemId(id: string | null | undefined): id is SecretItemId {
  return Boolean(id && id.startsWith('secret_'))
}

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
  rodColor?: string
  heldItemId?: string | null
  heldItemScale?: number
  showOffAt?: number | null
  money?: number
  fishCount?: number
  onlineSeconds?: number
  bio?: string
  isOwner?: boolean
  isFlying?: boolean
  flightGrantedByOwner?: boolean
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
  rodColor?: string
  heldItemId?: string | null
  heldItemScale?: number
  showOffAt?: number | null
  money?: number
  fishCount?: number
  onlineSeconds?: number
  bio?: string
  isOwner?: boolean
  isFlying?: boolean
  flightGrantedByOwner?: boolean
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

export interface FlightGrantPacket {
  type: 'flight_grant'
  toId: string
  allowed: boolean
  fromId?: string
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
  isOwner?: boolean
}

export interface ChatLogMessage {
  id: string
  senderId: string
  senderName: string
  text: string
  timestamp: number
  isSelf: boolean
  isOwner?: boolean
  isSystem?: boolean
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
  heldItemScale: undefined,
  showOffAt: null,
  money: economyState.money,
  fishCount: economyState.fishCount,
  onlineSeconds: onlineBaseSeconds,
  bio: loadLocalBio(),
  isOwner: loadInitialOwnerVerified(),
  isFlying: false,
  flightGrantedByOwner: false,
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
  let changed =
    localPlayerState.isHoldingRod !== isHoldingRod ||
    localPlayerState.isFishing !== isFishing
  localPlayerState.isHoldingRod = isHoldingRod
  localPlayerState.isFishing = isFishing
  if (isHoldingRod && isSecretItemId(localPlayerState.heldItemId)) {
    localPlayerState.heldItemId = null
    localPlayerState.heldItemScale = undefined
    localPlayerState.showOffAt = null
    changed = true
  }
  if (changed) {
    notifyLocalUiListeners()
  }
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

export const SELF_PROFILE_ID = '__self__'
let selectedProfileId: string | null = null
let incomingHandHoldReq: IncomingHandHoldRequest | null = null
let incomingHandHoldTimer: number | null = null
let pendingOutgoingReq: { reqId: string; toId: string; ts: number } | null = null
let handHoldStartedAt = 0
let handHoldPeerConfirmed = false
const HAND_HOLD_HANDSHAKE_GRACE_MS = 3500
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
  handHoldStartedAt = 0
  handHoldPeerConfirmed = false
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
  handHoldStartedAt = Date.now()
  handHoldPeerConfirmed = false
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

export function setLocalHeldItemId(itemId: string | null, scale?: number) {
  const nextScale = isSecretItemId(itemId)
    ? Math.min(1.8, Math.max(0.25, typeof scale === 'number' && Number.isFinite(scale) ? scale : 1))
    : undefined
  const changed =
    localPlayerState.heldItemId !== itemId || localPlayerState.heldItemScale !== nextScale
  localPlayerState.heldItemId = itemId
  localPlayerState.heldItemScale = nextScale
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

// Mutable vertical flight input for mobile/touch hold buttons (read in useFrame)
export const virtualFlyInput = { y: 0 }

export function setVirtualFlyInput(y: number) {
  virtualFlyInput.y = Math.max(-1, Math.min(1, y))
}

export function canLocalFly(): boolean {
  return Boolean(localPlayerState.isOwner || localPlayerState.flightGrantedByOwner)
}

export function setLocalFlying(enabled: boolean): boolean {
  if (enabled && !canLocalFly()) return false
  const next = Boolean(enabled)
  if (Boolean(localPlayerState.isFlying) === next) return next
  localPlayerState.isFlying = next
  if (next) {
    clearLocalOccupancy()
    if (localPlayerState.holdingWithId) {
      stopHandHolding(true)
    }
    if (localPlayerState.emote === 'sit' || localPlayerState.emote === 'sleep') {
      localPlayerState.emote = 'idle'
    }
  } else {
    virtualFlyInput.y = 0
  }
  notifyLocalUiListeners()
  flushLocalStateNow()
  return next
}

let sendFlightGrantFn: ((packet: FlightGrantPacket) => void) | null = null

export function ownerSetPlayerFlight(
  targetNameOrId: string,
  allowed: boolean,
): { ok: boolean; message: string } {
  if (!localPlayerState.isOwner) {
    return { ok: false, message: 'ต้องเป็นเจ้าของเกมเท่านั้น' }
  }
  const query = targetNameOrId.trim()
  if (!query) {
    return { ok: false, message: 'กรุณาใส่ชื่อผู้เล่นที่ต้องการ' }
  }
  const qLower = query.toLowerCase()
  const peers = Array.from(remotePlayersMap.values())

  // Priority: exact identity -> exact display name -> unique case-insensitive substring
  let matched =
    peers.find((p) => p.identity === query) ??
    peers.find((p) => (p.name || '').trim().toLowerCase() === qLower)

  if (!matched) {
    const partials = peers.filter(
      (p) =>
        (p.name || '').trim().toLowerCase().includes(qLower) ||
        p.identity.toLowerCase().includes(qLower),
    )
    if (partials.length === 1) {
      matched = partials[0]
    } else if (partials.length > 1) {
      return {
        ok: false,
        message: `พบหลายชื่อที่ตรงกับ "${query}" กรุณาพิมพ์ชื่อให้ชัดเจนขึ้น`,
      }
    }
  }

  if (!matched) {
    return { ok: false, message: `ไม่พบผู้เล่นชื่อ "${query}" ในห้องตอนนี้` }
  }

  if (!sendFlightGrantFn) {
    return { ok: false, message: 'ยังไม่ได้เชื่อมต่อห้อง LiveKit' }
  }

  sendFlightGrantFn({
    type: 'flight_grant',
    toId: matched.identity,
    allowed,
    fromId: localPlayerIdentity || undefined,
  })
  // Optimistically mirror into local peer map so Owner UI updates immediately
  matched.flightGrantedByOwner = allowed
  if (!allowed) matched.isFlying = false
  notifyRosterListeners()

  const label = matched.name || matched.identity
  return {
    ok: true,
    message: allowed
      ? `มอบสิทธิ์บินให้ ${label} แล้ว`
      : `ยกเลิกสิทธิ์บินของ ${label} แล้ว`,
  }
}

export function ownerSpawnSecretItem(alias: string, scale = 1): { ok: boolean; message: string } {
  if (!localPlayerState.isOwner) return { ok: false, message: 'ต้องเป็นเจ้าของเกมเท่านั้น' }
  const key = alias.trim().toLowerCase()
  const secretId = SECRET_ITEM_ALIAS_MAP[key]
  if (!secretId) {
    return {
      ok: false,
      message:
        'ไม่พบโมเดลนี้ (ลอง: doraemon, chiikawa, elephant, baby-elephant, snowman, xmas-tree, giant-fish, phra-phirun, clear)',
    }
  }
  const safeScale = Number.isFinite(scale) ? Math.min(1.8, Math.max(0.25, scale)) : 1
  const res = addSecretGiftToInventory(secretId)
  if (!res.ok) return res
  setLocalHeldItemId(secretId, safeScale)
  return {
    ok: true,
    message: `เสก ${key} (x${safeScale.toFixed(2)}) เข้าแท็บของขวัญและถือในมือแล้ว! กด G เพื่อยกโชว์`,
  }
}

export function ownerClearHeldItem(): boolean {
  if (!localPlayerState.isOwner) return false
  if (isSecretItemId(localPlayerState.heldItemId)) {
    clearHeldItemOnly()
    setLocalHeldItemId(null)
    return true
  }
  return false
}

export function ownerAddMoney(delta: number): number | null {
  if (!localPlayerState.isOwner || !Number.isFinite(delta)) return null
  const next = Math.max(0, Math.min(999_999_999, Math.floor(economyState.money + delta)))
  setMoney(next)
  flushLocalStateNow()
  return next
}

export function ownerSetMoney(amount: number): number | null {
  if (!localPlayerState.isOwner || !Number.isFinite(amount)) return null
  const next = Math.max(0, Math.min(999_999_999, Math.floor(amount)))
  setMoney(next)
  flushLocalStateNow()
  return next
}

export function ownerTurnOff() {
  localPlayerState.isOwner = false
  localPlayerState.isFlying = false
  virtualFlyInput.y = 0
  try {
    window.localStorage.removeItem(OWNER_HASH_STORAGE_KEY)
  } catch {
    // Ignore storage errors
  }
  if (isSecretItemId(localPlayerState.heldItemId)) {
    clearHeldItemOnly()
    localPlayerState.heldItemId = null
    localPlayerState.heldItemScale = undefined
    localPlayerState.showOffAt = null
  }
  notifyLocalUiListeners()
  flushLocalStateNow()
}

export function pushLocalSystemChat(text: string) {
  const timestamp = Date.now()
  const id = `sys-${timestamp}-${Math.random().toString(36).slice(2, 6)}`
  appendChatMessage(
    {
      id,
      senderId: 'system',
      senderName: 'ระบบ',
      text,
      timestamp,
      isSelf: true,
      isSystem: true,
    },
    id,
  )
}

async function handleLocalSlashCommand(cleaned: string) {
  const parts = cleaned.split(/\s+/).filter(Boolean)
  const cmd = (parts[0] ?? '').toLowerCase()

  if (cmd === '/owner') {
    const arg = parts.slice(1).join(' ').trim()
    if (arg.toLowerCase() === 'off') {
      ownerTurnOff()
      pushLocalSystemChat('ปิดโหมดเจ้าของเกมเรียบร้อย')
      return
    }
    if (!arg || !EXPECTED_OWNER_HASH) {
      pushLocalSystemChat('รหัสยืนยันไม่ถูกต้อง')
      return
    }
    const hashed = (await sha256Hex(arg)).toLowerCase()
    if (constantTimeEqual(hashed, EXPECTED_OWNER_HASH)) {
      localPlayerState.isOwner = true
      try {
        window.localStorage.setItem(OWNER_HASH_STORAGE_KEY, hashed)
      } catch {
        // Ignore storage errors
      }
      notifyLocalUiListeners()
      flushLocalStateNow()
      pushLocalSystemChat('ยืนยันตัวตนเจ้าของเกมสำเร็จ! กดปุ่มมงกุฎมุมขวาบนหรือพิมพ์ /help')
    } else {
      pushLocalSystemChat('รหัสยืนยันไม่ถูกต้อง')
    }
    return
  }

  // All remaining slash commands require verified owner status; swallow silently if not owner
  if (!localPlayerState.isOwner) return

  if (cmd === '/help') {
    pushLocalSystemChat(
      'คำสั่งลับ: /fly [on|off], /money <จำนวน> (หรือ /money set <จำนวน>), /spawn doraemon|chiikawa|elephant|baby-elephant|snowman|xmas-tree|giant-fish|phra-phirun [0.25-1.8], /clear, /owner off',
    )
    return
  }

  if (cmd === '/fly') {
    const arg1 = (parts[1] ?? '').trim()
    const arg1Low = arg1.toLowerCase()
    const restAfter1 = parts.slice(2).join(' ').trim()

    // "/fly off <playerName>" revokes another player's flight
    if ((arg1Low === 'off' || arg1Low === '0' || arg1Low === 'false') && restAfter1) {
      const res = ownerSetPlayerFlight(restAfter1, false)
      pushLocalSystemChat(res.message)
      return
    }
    // "/fly on <playerName>" grants another player flight
    if ((arg1Low === 'on' || arg1Low === '1' || arg1Low === 'true') && restAfter1) {
      const res = ownerSetPlayerFlight(restAfter1, true)
      pushLocalSystemChat(res.message)
      return
    }
    // "/fly <playerName>" grants another player flight when arg1 isn't a boolean flag
    if (arg1 && !['on', 'off', '1', '0', 'true', 'false'].includes(arg1Low)) {
      const targetName = parts.slice(1).join(' ').trim()
      const res = ownerSetPlayerFlight(targetName, true)
      pushLocalSystemChat(res.message)
      return
    }

    const next =
      arg1Low === 'off' || arg1Low === '0' || arg1Low === 'false'
        ? false
        : arg1Low === 'on' || arg1Low === '1' || arg1Low === 'true'
          ? true
          : !Boolean(localPlayerState.isFlying)
    setLocalFlying(next)
    pushLocalSystemChat(
      next
        ? 'เปิดโหมดบินแล้ว! (Space ขึ้น / C หรือ Q ลง / Shift บินเร็ว)'
        : 'ปิดโหมดบิน กำลังลงจอดพื้น',
    )
    return
  }

  if (cmd === '/money') {
    const arg1 = (parts[1] ?? '').toLowerCase()
    if (arg1 === 'set') {
      const val = Number(parts[2])
      if (!Number.isFinite(val) || val < 0) {
        pushLocalSystemChat('ตัวอย่าง: /money set 5000')
        return
      }
      const next = ownerSetMoney(val)
      if (next !== null) {
        pushLocalSystemChat(`ตั้งค่าเงินเป็น ${next.toLocaleString()} ฿ แล้ว`)
      }
      return
    }
    const delta = Number(parts[1])
    if (!Number.isFinite(delta) || delta === 0) {
      pushLocalSystemChat('ตัวอย่าง: /money 1000 หรือ /money set 5000')
      return
    }
    const next = ownerAddMoney(delta)
    if (next !== null) {
      pushLocalSystemChat(
        `${delta > 0 ? '+' : ''}${Math.floor(delta).toLocaleString()} ฿ (รวม ${next.toLocaleString()} ฿)`,
      )
    }
    return
  }

  if (cmd === '/clear') {
    if (ownerClearHeldItem()) {
      pushLocalSystemChat('เก็บของเสกออกจากมือแล้ว (ยังอยู่ในกระเป๋าแท็บของขวัญ)')
    }
    return
  }

  if (cmd === '/spawn') {
    const sub = (parts[1] ?? '').toLowerCase()
    if (sub === 'clear') {
      if (ownerClearHeldItem()) {
        pushLocalSystemChat('เก็บของเสกออกจากมือแล้ว (ยังอยู่ในกระเป๋าแท็บของขวัญ)')
      }
      return
    }
    const rawScale = parts[2] !== undefined ? Number(parts[2]) : 1
    const res = ownerSpawnSecretItem(sub, rawScale)
    pushLocalSystemChat(res.message)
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
  // Intercept ALL slash commands before broadcasting publicly (never leak secrets)
  if (cleaned.startsWith('/')) {
    void handleLocalSlashCommand(cleaned)
    return
  }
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
      isOwner: Boolean(localPlayerState.isOwner),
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
    let lastSentRodColor = economyState.rodColor
    let lastSentHeldItemId: string | null = null
    let lastSentHeldItemScale: number | undefined = undefined
    let lastSentShowOffAt: number | null = null
    let lastSentIsOwner = false
    let lastSentIsFlying = false
    let lastSentFlightGranted = false
    let lastSentAt = 0

    // Keep local money, fishCount & rodColor mirrored into localPlayerState without spamming packets
    localPlayerState.money = economyState.money
    localPlayerState.fishCount = economyState.fishCount
    localPlayerState.rodColor = economyState.rodColor
    const unsubEconomy = subscribeEconomy(() => {
      if (
        localPlayerState.money !== economyState.money ||
        localPlayerState.fishCount !== economyState.fishCount
      ) {
        localPlayerState.money = economyState.money
        localPlayerState.fishCount = economyState.fishCount
        localProfileVersion += 1
      }
      if (localPlayerState.rodColor !== economyState.rodColor) {
        localPlayerState.rodColor = economyState.rodColor
        notifyLocalUiListeners()
        flushLocalStateNow()
      }
      // If user equips a rod or switches away from a secret_* item, keep state in sync
      if (economyState.isHoldingRod && isSecretItemId(localPlayerState.heldItemId)) {
        localPlayerState.heldItemId = null
        localPlayerState.heldItemScale = undefined
        localPlayerState.showOffAt = null
        notifyLocalUiListeners()
        flushLocalStateNow()
      } else if (
        economyState.heldItemId &&
        economyState.heldItemId !== localPlayerState.heldItemId &&
        isSecretItemId(localPlayerState.heldItemId)
      ) {
        localPlayerState.heldItemId = economyState.heldItemId
        localPlayerState.heldItemScale = undefined
        localPlayerState.showOffAt = null
        notifyLocalUiListeners()
        flushLocalStateNow()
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
        ...(localPlayerState.isOwner ? { isOwner: true } : {}),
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

    sendFlightGrantFn = (packet) => {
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
      const rodColor = sanitizeRodColor(economyState.rodColor)
      const rodColorChanged = rodColor !== lastSentRodColor
      const heldItemId = localPlayerState.heldItemId ?? null
      const heldItemScale = isSecretItemId(heldItemId)
        ? localPlayerState.heldItemScale ?? 1
        : undefined
      const showOffAt = localPlayerState.showOffAt ?? null
      const isOwner = Boolean(localPlayerState.isOwner)
      const ownerChanged = isOwner !== lastSentIsOwner
      const flightGrantedByOwner = Boolean(localPlayerState.flightGrantedByOwner)
      const flightGrantedChanged = flightGrantedByOwner !== lastSentFlightGranted
      const isFlying = Boolean(localPlayerState.isFlying) && canLocalFly()
      const flyingChanged = isFlying !== lastSentIsFlying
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
        ownerChanged ||
        flyingChanged ||
        flightGrantedChanged ||
        posMoved ||
        localPlayerState.isMoving !== lastSentMoving ||
        localPlayerState.name !== lastSentName ||
        localPlayerState.emote !== lastSentEmote ||
        occupiedSlotId !== lastSentSlotId ||
        occupiedAt !== lastSentOccupiedAt ||
        isHoldingRod !== lastSentHoldingRod ||
        isFishing !== lastSentFishing ||
        rodColorChanged ||
        heldItemId !== lastSentHeldItemId ||
        heldItemScale !== lastSentHeldItemScale ||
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
                money: Math.max(0, Math.floor(Number(economyState.money) || 0)),
                fishCount: Math.max(0, Math.floor(Number(economyState.fishCount) || 0)),
                bio: localPlayerState.bio ?? '',
              }
            : {}),
          ...(includeOnline
            ? { onlineSeconds: getLiveOnlineSeconds() }
            : {}),
          ...(isOwner ? { isOwner: true } : ownerChanged ? { isOwner: false } : {}),
          ...(isFlying ? { isFlying: true } : flyingChanged ? { isFlying: false } : {}),
          ...(flightGrantedByOwner
            ? { flightGrantedByOwner: true }
            : flightGrantedChanged
              ? { flightGrantedByOwner: false }
              : {}),
          holdingWithId,
          holdingRole,
          currentSeatId: seatId,
          ridingId,
          occupiedSlotId,
          occupiedAt,
          isHoldingRod,
          isFishing,
          rodColor,
          heldItemId,
          ...(heldItemScale !== undefined ? { heldItemScale } : {}),
          showOffAt,
        }
        const bytes = encoder.encode(JSON.stringify(packet))
        // Send profile/online/owner/avatar/holding updates reliably so Leaderboard & Profile never miss them
        room.localParticipant
          .publishData(bytes, {
            reliable:
              force ||
              avatarChanged ||
              holdingChanged ||
              ownerChanged ||
              flyingChanged ||
              flightGrantedChanged ||
              rodColorChanged ||
              includeProfile ||
              includeOnline,
          })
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
        lastSentRodColor = rodColor
        lastSentHeldItemId = heldItemId
        lastSentHeldItemScale = heldItemScale
        lastSentShowOffAt = showOffAt
        lastSentIsOwner = isOwner
        lastSentIsFlying = isFlying
        lastSentFlightGranted = flightGrantedByOwner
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
          Partial<Omit<HandHoldStopPacket, 'type'>> &
          Partial<Omit<FlightGrantPacket, 'type'>> & { type?: string }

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
            handHoldStartedAt = Date.now()
            handHoldPeerConfirmed = false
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
          raw.type === 'flight_grant' &&
          typeof raw.toId === 'string' &&
          typeof raw.allowed === 'boolean'
        ) {
          // Only accept flight_grant packets sent by a verified Owner peer
          const senderPeer = remotePlayersMap.get(identity)
          if (!senderPeer?.isOwner) return
          if (raw.toId !== room.localParticipant.identity) return
          const allowed = Boolean(raw.allowed)
          localPlayerState.flightGrantedByOwner = allowed
          if (allowed) {
            setLocalFlying(true)
            pushLocalSystemChat(
              'เจ้าของเกมมอบสิทธิ์บินให้คุณแล้ว! (Space ขึ้น / C หรือ Q ลง / Shift บินเร็ว)',
            )
          } else {
            setLocalFlying(false)
            pushLocalSystemChat('เจ้าของเกมยกเลิกสิทธิ์บินของคุณแล้ว')
          }
          notifyLocalUiListeners()
          flushLocalStateNow()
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
                isOwner:
                  typeof raw.isOwner === 'boolean'
                    ? raw.isOwner
                    : Boolean(existing?.isOwner),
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
        const rodColor =
          typeof raw.rodColor === 'string' && raw.rodColor.trim()
            ? sanitizeRodColor(raw.rodColor)
            : existing?.rodColor
        const heldItemId = typeof raw.heldItemId === 'string' ? raw.heldItemId : null
        const heldItemScale =
          typeof raw.heldItemScale === 'number' && Number.isFinite(raw.heldItemScale)
            ? Math.min(1.8, Math.max(0.25, raw.heldItemScale))
            : undefined
        const showOffAt = typeof raw.showOffAt === 'number' ? raw.showOffAt : null
        const isOwner =
          typeof raw.isOwner === 'boolean' ? raw.isOwner : Boolean(existing?.isOwner)
        const isFlying =
          typeof raw.isFlying === 'boolean' ? raw.isFlying : Boolean(existing?.isFlying)
        const flightGrantedByOwner =
          typeof raw.flightGrantedByOwner === 'boolean'
            ? raw.flightGrantedByOwner
            : Boolean(existing?.flightGrantedByOwner)
        const money =
          typeof raw.money === 'number' && Number.isFinite(raw.money)
            ? Math.max(0, Math.floor(raw.money))
            : existing?.money
        const fishCount =
          typeof raw.fishCount === 'number' && Number.isFinite(raw.fishCount)
            ? Math.max(0, Math.floor(raw.fishCount))
            : existing?.fishCount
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
          rodColor,
          heldItemId,
          heldItemScale,
          showOffAt,
          money,
          fishCount,
          onlineSeconds,
          bio,
          isOwner,
          isFlying,
          flightGrantedByOwner,
          holdingWithId,
          holdingRole,
          lastSeen: nowRecv,
          vx,
          vz,
        })

        // Auto-release hand-holding if our partner sat/rode or stopped holding with us.
        // Guard against stale in-flight 'pos' packets arriving during the initial accept handshake!
        if (localPlayerState.holdingWithId === identity) {
          const peerOccupied = Boolean(occupiedSlotId || currentSeatId || ridingId)
          if (raw.holdingWithId === room.localParticipant.identity) {
            handHoldPeerConfirmed = true
          }
          const pastGrace = Date.now() - handHoldStartedAt >= HAND_HOLD_HANDSHAKE_GRACE_MS
          const peerExplicitlyOther =
            typeof raw.holdingWithId === 'string' &&
            raw.holdingWithId !== room.localParticipant.identity
          const peerClearedAfterSync =
            raw.holdingWithId === null && (handHoldPeerConfirmed || pastGrace)
          if (peerOccupied || peerExplicitlyOther || peerClearedAfterSync) {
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
    // If room is already connected when this effect mounts, immediately push full state (money + onlineSeconds + bio + avatar)
    if (room.state === ConnectionState.Connected) {
      publishPosNow(true)
    }
    })

    applyAllRemoteVoiceVolumes()
    // If room is already connected when this effect mounts, immediately push full state (money + onlineSeconds + bio + avatar)
    if (room.state === ConnectionState.Connected) {
      publishPosNow(true)
    }

    const timerId = window.setInterval(() => {
      publishPosNow(false)
      // Apply proximity + Settings voice volume to every remote participant's audio track via Web Audio GainNode
      applyAllRemoteVoiceVolumes()
    // If room is already connected when this effect mounts, immediately push full state (money + onlineSeconds + bio + avatar)
    if (room.state === ConnectionState.Connected) {
      publishPosNow(true)
    }
    }, SYNC_INTERVAL_MS)

    return () => {
      sendChatFn = null
      sendBoardGameFn = null
      sendGiftGiveFn = null
      sendHandHoldFn = null
      sendFlightGrantFn = null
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
