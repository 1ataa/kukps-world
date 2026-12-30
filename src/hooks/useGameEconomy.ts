// Shared economy, fishing & inventory store persisted in localStorage

export type FishRarity = 'common' | 'uncommon' | 'rare' | 'legendary' | 'trash'

export interface FishDef {
  id: string
  name: string
  icon: string
  rarity: FishRarity
  price: number
  minWeight: number
  maxWeight: number
}

export interface InventoryItem {
  id: string
  name: string
  icon: string
  rarity: FishRarity
  price: number
  quantity: number
  lastWeight?: number
}

export interface CatchResult {
  item: FishDef
  weight: number
  timestamp: number
}

export const INVENTORY_MAX_SLOTS = 20
export const MONEY_STORAGE_KEY = 'kukps_money'
export const INVENTORY_STORAGE_KEY = 'kukps_inventory'
export const ROD_STORAGE_KEY = 'kukps_has_rod'
export const HOLD_ROD_STORAGE_KEY = 'kukps_hold_rod'
export const DEFAULT_MONEY = 100

export const RARITY_META: Record<FishRarity, { label: string; color: string; bg: string; border: string }> = {
  common: { label: 'ทั่วไป', color: '#475569', bg: '#f1f5f9', border: '#cbd5e1' },
  uncommon: { label: 'ไม่ธรรมดา', color: '#047857', bg: '#ecfdf5', border: '#6ee7b7' },
  rare: { label: 'หายาก', color: '#1d4ed8', bg: '#eff6ff', border: '#93c5fd' },
  legendary: { label: 'ตำนาน', color: '#b45309', bg: '#fffbeb', border: '#fcd34d' },
  trash: { label: 'ขยะ', color: '#6b7280', bg: '#f3f4f6', border: '#d1d5db' },
}

export const FISH_TABLE: Record<FishRarity, { weight: number; items: FishDef[] }> = {
  common: {
    weight: 60,
    items: [
      { id: 'tilapia', name: 'ปลานิล', icon: '🐟', rarity: 'common', price: 20, minWeight: 0.4, maxWeight: 1.8 },
      { id: 'silver_barb', name: 'ปลาตะเพียน', icon: '🐠', rarity: 'common', price: 25, minWeight: 0.3, maxWeight: 1.2 },
      { id: 'catfish', name: 'ปลาดุก', icon: '🐟', rarity: 'common', price: 30, minWeight: 0.5, maxWeight: 2.1 },
    ],
  },
  uncommon: {
    weight: 25,
    items: [
      { id: 'snakehead', name: 'ปลาช่อน', icon: '🐟', rarity: 'uncommon', price: 60, minWeight: 0.9, maxWeight: 3.2 },
      { id: 'featherback', name: 'ปลากราย', icon: '🐠', rarity: 'uncommon', price: 70, minWeight: 1.0, maxWeight: 3.8 },
      { id: 'goldfish', name: 'ปลาทอง', icon: '🐡', rarity: 'uncommon', price: 50, minWeight: 0.1, maxWeight: 0.5 },
    ],
  },
  rare: {
    weight: 12,
    items: [
      { id: 'striped_catfish', name: 'ปลาสวาย', icon: '🐋', rarity: 'rare', price: 150, minWeight: 2.0, maxWeight: 8.5 },
      { id: 'koi', name: 'ปลาคาร์ป', icon: '🎏', rarity: 'rare', price: 200, minWeight: 1.2, maxWeight: 5.5 },
      { id: 'giant_gourami', name: 'ปลาแรด', icon: '🐡', rarity: 'rare', price: 180, minWeight: 1.5, maxWeight: 4.8 },
    ],
  },
  legendary: {
    weight: 3,
    items: [
      { id: 'mekong_giant', name: 'ปลาบึก', icon: '🐳', rarity: 'legendary', price: 500, minWeight: 15, maxWeight: 65 },
      { id: 'naga_fish', name: 'ปลาพญานาค', icon: '🐉', rarity: 'legendary', price: 1000, minWeight: 8, maxWeight: 28 },
    ],
  },
  trash: {
    weight: 5,
    items: [
      { id: 'old_boot', name: 'รองเท้าเก่า', icon: '🥾', rarity: 'trash', price: 2, minWeight: 0.4, maxWeight: 0.9 },
      { id: 'seaweed', name: 'สาหร่าย', icon: '🌿', rarity: 'trash', price: 1, minWeight: 0.1, maxWeight: 0.4 },
    ],
  },
}

const TOTAL_RARITY_WEIGHT = Object.values(FISH_TABLE).reduce((sum, entry) => sum + entry.weight, 0)

export function rollCatch(): CatchResult {
  let r = Math.random() * TOTAL_RARITY_WEIGHT
  let chosenRarity: FishRarity = 'common'
  for (const [rarity, entry] of Object.entries(FISH_TABLE) as Array<[FishRarity, { weight: number; items: FishDef[] }]>) {
    if (r < entry.weight) {
      chosenRarity = rarity
      break
    }
    r -= entry.weight
  }
  const pool = FISH_TABLE[chosenRarity].items
  const item = pool[Math.floor(Math.random() * pool.length)]
  const rawWeight = item.minWeight + Math.random() * (item.maxWeight - item.minWeight)
  const weight = Math.round(rawWeight * 100) / 100
  return { item, weight, timestamp: Date.now() }
}

function readMoney(): number {
  try {
    const raw = window.localStorage.getItem(MONEY_STORAGE_KEY)
    if (raw === null) return DEFAULT_MONEY
    const n = Number(raw)
    if (!Number.isFinite(n) || n < 0) return DEFAULT_MONEY
    return Math.floor(n)
  } catch {
    return DEFAULT_MONEY
  }
}

function readInventory(): InventoryItem[] {
  try {
    const raw = window.localStorage.getItem(INVENTORY_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((x): x is InventoryItem => Boolean(x && typeof x.id === 'string' && typeof x.quantity === 'number' && x.quantity > 0))
      .slice(0, INVENTORY_MAX_SLOTS)
  } catch {
    return []
  }
}

function readBool(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === 'true'
  } catch {
    return false
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore storage quota/private mode errors
  }
}

export interface EconomyState {
  money: number
  inventory: InventoryItem[]
  hasFishingRod: boolean
  isHoldingRod: boolean
  inventoryOpen: boolean
  fishShopOpen: boolean
  lastCatch: CatchResult | null
  fishingStatus: 'idle' | 'casting'
}

export const economyState: EconomyState = {
  money: readMoney(),
  inventory: readInventory(),
  hasFishingRod: readBool(ROD_STORAGE_KEY),
  isHoldingRod: readBool(HOLD_ROD_STORAGE_KEY),
  inventoryOpen: false,
  fishShopOpen: false,
  lastCatch: null,
  fishingStatus: 'idle',
}

type Listener = () => void
const listeners = new Set<Listener>()

function notify() {
  listeners.forEach((fn) => fn())
}

export function subscribeEconomy(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function setMoney(next: number) {
  const safe = Math.max(0, Math.floor(next))
  economyState.money = safe
  writeStorage(MONEY_STORAGE_KEY, String(safe))
  notify()
}

export function pickupFishingRod() {
  economyState.hasFishingRod = true
  economyState.isHoldingRod = true
  writeStorage(ROD_STORAGE_KEY, 'true')
  writeStorage(HOLD_ROD_STORAGE_KEY, 'true')
  notify()
}

export function toggleHoldRod() {
  if (!economyState.hasFishingRod) return
  economyState.isHoldingRod = !economyState.isHoldingRod
  writeStorage(HOLD_ROD_STORAGE_KEY, economyState.isHoldingRod ? 'true' : 'false')
  notify()
}

export function setInventoryOpen(open: boolean) {
  economyState.inventoryOpen = open
  if (open) economyState.fishShopOpen = false
  notify()
}

export function setFishShopOpen(open: boolean) {
  economyState.fishShopOpen = open
  if (open) economyState.inventoryOpen = false
  notify()
}

export function setFishingStatus(status: 'idle' | 'casting') {
  if (economyState.fishingStatus === status) return
  economyState.fishingStatus = status
  notify()
}

export function clearLastCatch() {
  if (!economyState.lastCatch) return
  economyState.lastCatch = null
  notify()
}

export function addCaughtItem(result: CatchResult): boolean {
  const existing = economyState.inventory.find((i) => i.id === result.item.id)
  if (existing) {
    existing.quantity += 1
    existing.lastWeight = result.weight
  } else {
    if (economyState.inventory.length >= INVENTORY_MAX_SLOTS) {
      return false
    }
    economyState.inventory = [
      ...economyState.inventory,
      {
        id: result.item.id,
        name: result.item.name,
        icon: result.item.icon,
        rarity: result.item.rarity,
        price: result.item.price,
        quantity: 1,
        lastWeight: result.weight,
      },
    ]
  }
  economyState.lastCatch = result
  writeStorage(INVENTORY_STORAGE_KEY, JSON.stringify(economyState.inventory))
  notify()
  return true
}

export function sellInventoryItem(itemId: string, sellQty = 1): number {
  const idx = economyState.inventory.findIndex((i) => i.id === itemId)
  if (idx === -1) return 0
  const item = economyState.inventory[idx]
  const qty = Math.min(item.quantity, Math.max(1, sellQty))
  const earned = qty * item.price

  const next = [...economyState.inventory]
  if (item.quantity - qty <= 0) {
    next.splice(idx, 1)
  } else {
    next[idx] = { ...item, quantity: item.quantity - qty }
  }
  economyState.inventory = next
  economyState.money = Math.max(0, economyState.money + earned)
  writeStorage(INVENTORY_STORAGE_KEY, JSON.stringify(next))
  writeStorage(MONEY_STORAGE_KEY, String(economyState.money))
  notify()
  return earned
}

export function sellAllFish(): number {
  let total = 0
  for (const item of economyState.inventory) {
    total += item.price * item.quantity
  }
  if (total <= 0) return 0
  economyState.inventory = []
  economyState.money = Math.max(0, economyState.money + total)
  writeStorage(INVENTORY_STORAGE_KEY, '[]')
  writeStorage(MONEY_STORAGE_KEY, String(economyState.money))
  notify()
  return total
}
