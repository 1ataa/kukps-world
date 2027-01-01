// Shared economy, fishing & inventory store persisted in localStorage

export type FishRarity = 'common' | 'uncommon' | 'rare' | 'legendary' | 'trash'
export type ItemCategory = 'fish' | 'gift'

export interface FishDef {
  id: string
  name: string
  icon: string
  rarity: FishRarity
  price: number
  minWeight: number
  maxWeight: number
}

export interface GiftDef {
  id: string
  name: string
  icon: string
  price: number
  description: string
  shopHidden?: boolean
  obtainableOnlyByCommand?: boolean
  isSpecial?: boolean
}

export const GIFT_CATALOG: GiftDef[] = [
  { id: 'red_rose', name: 'ดอกกุหลาบแดง', icon: '🌹', price: 100, description: 'กุหลาบแดงสดแทนใจ' },
  { id: 'sunflower', name: 'ดอกทานตะวัน', icon: '🌻', price: 120, description: 'สดใสอบอุ่นเหมือนแดดยามเช้า' },
  { id: 'teddy_brown', name: 'ตุ๊กตาหมีน้ำตาล', icon: '🧸', price: 150, description: 'น้องหมีขนนุ่มน่ากอด' },
  { id: 'flower_bouquet', name: 'ช่อดอกไม้รวม', icon: '💐', price: 180, description: 'ช่อดอกไม้หลากสีสุดพิเศษ' },
  { id: 'teddy_pink', name: 'ตุ๊กตาหมีชมพู', icon: '🎀', price: 200, description: 'น้องหมีสีชมพูพาสเทลสุดน่ารัก' },
  // Special owner-spawned gifts (hidden from shop & non-sellable; tradeable via gift_give)
  {
    id: 'secret_elephant',
    name: 'ช้างแม่จิ๋ว',
    icon: '🐘',
    price: 0,
    description: 'ของขวัญพิเศษจากเจ้าของเกม',
    shopHidden: true,
    obtainableOnlyByCommand: true,
    isSpecial: true,
  },
  {
    id: 'secret_baby_elephant',
    name: 'ลูกช้างจิ๋ว',
    icon: '🐘',
    price: 0,
    description: 'ของขวัญพิเศษจากเจ้าของเกม',
    shopHidden: true,
    obtainableOnlyByCommand: true,
    isSpecial: true,
  },
  {
    id: 'secret_snowman',
    name: 'ตุ๊กตาหิมะ',
    icon: '⛄',
    price: 0,
    description: 'ของขวัญพิเศษจากเจ้าของเกม',
    shopHidden: true,
    obtainableOnlyByCommand: true,
    isSpecial: true,
  },
  {
    id: 'secret_xmas_tree',
    name: 'ต้นคริสต์มาสจิ๋ว',
    icon: '🎄',
    price: 0,
    description: 'ของขวัญพิเศษจากเจ้าของเกม',
    shopHidden: true,
    obtainableOnlyByCommand: true,
    isSpecial: true,
  },
  {
    id: 'secret_giant_fish',
    name: 'ปลายักษ์ตำนาน',
    icon: '🐉',
    price: 0,
    description: 'ของขวัญพิเศษจากเจ้าของเกม',
    shopHidden: true,
    obtainableOnlyByCommand: true,
    isSpecial: true,
  },
  {
    id: 'secret_phra_phirun',
    name: 'องค์พระพิรุณจิ๋ว',
    icon: '🔱',
    price: 0,
    description: 'ของขวัญพิเศษจากเจ้าของเกม',
    shopHidden: true,
    obtainableOnlyByCommand: true,
    isSpecial: true,
  },
  {
    id: 'secret_doraemon',
    name: 'โดราเอมอน',
    icon: '🔔',
    price: 0,
    description: 'ของขวัญพิเศษจากเจ้าของเกม',
    shopHidden: true,
    obtainableOnlyByCommand: true,
    isSpecial: true,
  },
  {
    id: 'secret_chiikawa',
    name: 'ชีกาวะ',
    icon: '🤍',
    price: 0,
    description: 'ของขวัญพิเศษจากเจ้าของเกม',
    shopHidden: true,
    obtainableOnlyByCommand: true,
    isSpecial: true,
  },
]

export const SHOP_GIFT_CATALOG: GiftDef[] = GIFT_CATALOG.filter(
  (g) => !g.shopHidden && !g.obtainableOnlyByCommand,
)

export function getGiftDef(id: string): GiftDef | undefined {
  return GIFT_CATALOG.find((g) => g.id === id)
}

export interface InventoryItem {
  id: string
  name: string
  icon: string
  rarity: FishRarity
  price: number
  quantity: number
  lastWeight?: number
  category?: ItemCategory
}

export interface CatchResult {
  item: FishDef
  weight: number
  timestamp: number
}

export const INVENTORY_MAX_SLOTS = 40
export const MONEY_STORAGE_KEY = 'kukps_money'
export const INVENTORY_STORAGE_KEY = 'kukps_inventory'
export const ROD_STORAGE_KEY = 'kukps_has_rod'
export const HOLD_ROD_STORAGE_KEY = 'kukps_hold_rod'
export const HELD_ITEM_STORAGE_KEY = 'kukps_held_item'
export const FISH_COUNT_STORAGE_KEY = 'kukps_fish_count'
export const ROD_COLOR_STORAGE_KEY = 'kukps_rod_color'
export const DEFAULT_ROD_COLOR = '#059669'
export const DEFAULT_MONEY = 100

export const ROD_COLOR_OPTIONS: Array<{ color: string; label: string }> = [
  { color: '#059669', label: 'เขียวมรกต (เดิม)' },
  { color: '#2563eb', label: 'น้ำเงิน' },
  { color: '#dc2626', label: 'แดง' },
  { color: '#f59e0b', label: 'เหลืองทอง' },
  { color: '#ec4899', label: 'ชมพู' },
  { color: '#7c3aed', label: 'ม่วง' },
  { color: '#334155', label: 'เทาเข้ม' },
  { color: '#f8fafc', label: 'ขาว' },
]

const VALID_ROD_COLORS = new Set(ROD_COLOR_OPTIONS.map((o) => o.color.toLowerCase()))

export function sanitizeRodColor(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_ROD_COLOR
  const normalized = raw.trim().toLowerCase()
  if (VALID_ROD_COLORS.has(normalized)) return normalized
  return /^#[0-9a-f]{6}$/.test(normalized) ? normalized : DEFAULT_ROD_COLOR
}

export function readRodColor(): string {
  try {
    return sanitizeRodColor(window.localStorage.getItem(ROD_COLOR_STORAGE_KEY))
  } catch {
    return DEFAULT_ROD_COLOR
  }
}

export const RARITY_META: Record<FishRarity, { label: string; color: string; bg: string; border: string }> = {
  common: { label: 'ทั่วไป', color: '#475569', bg: '#f1f5f9', border: '#cbd5e1' },
  uncommon: { label: 'ไม่ธรรมดา', color: '#047857', bg: '#ecfdf5', border: '#6ee7b7' },
  rare: { label: 'หายาก', color: '#1d4ed8', bg: '#eff6ff', border: '#93c5fd' },
  legendary: { label: 'ตำนาน', color: '#b45309', bg: '#fffbeb', border: '#fcd34d' },
  trash: { label: 'ขยะ', color: '#6b7280', bg: '#f3f4f6', border: '#d1d5db' },
}

export const FISH_TABLE: Record<FishRarity, { weight: number; items: FishDef[] }> = {
  common: {
    weight: 56,
    items: [
      { id: 'tilapia', name: 'ปลานิล', icon: '🐟', rarity: 'common', price: 20, minWeight: 0.4, maxWeight: 1.8 },
      { id: 'silver_barb', name: 'ปลาตะเพียน', icon: '🐠', rarity: 'common', price: 25, minWeight: 0.3, maxWeight: 1.2 },
      { id: 'catfish', name: 'ปลาดุก', icon: '🐟', rarity: 'common', price: 30, minWeight: 0.5, maxWeight: 2.1 },
      { id: 'minnow', name: 'ปลาซิว', icon: '🐟', rarity: 'common', price: 15, minWeight: 0.05, maxWeight: 0.2 },
      { id: 'betta', name: 'ปลากัด', icon: '🐠', rarity: 'common', price: 35, minWeight: 0.03, maxWeight: 0.08 },
      { id: 'climbing_perch', name: 'ปลาหมอ', icon: '🐟', rarity: 'common', price: 28, minWeight: 0.2, maxWeight: 0.8 },
      { id: 'guppy', name: 'ปลาหางนกยูง', icon: '🐠', rarity: 'common', price: 22, minWeight: 0.01, maxWeight: 0.04 },
    ],
  },
  uncommon: {
    weight: 26,
    items: [
      { id: 'snakehead', name: 'ปลาช่อน', icon: '🐟', rarity: 'uncommon', price: 60, minWeight: 0.9, maxWeight: 3.2 },
      { id: 'featherback', name: 'ปลากราย', icon: '🐠', rarity: 'uncommon', price: 70, minWeight: 1.0, maxWeight: 3.8 },
      { id: 'goldfish', name: 'ปลาทอง', icon: '🐡', rarity: 'uncommon', price: 50, minWeight: 0.1, maxWeight: 0.5 },
      { id: 'golden_tilapia', name: 'ปลานิลทอง', icon: '🐠', rarity: 'uncommon', price: 85, minWeight: 0.6, maxWeight: 2.4 },
      { id: 'red_tilapia', name: 'ปลาทับทิม', icon: '🐟', rarity: 'uncommon', price: 75, minWeight: 0.7, maxWeight: 2.6 },
      { id: 'walking_catfish', name: 'ปลาดุกอุย', icon: '🐟', rarity: 'uncommon', price: 65, minWeight: 0.5, maxWeight: 2.2 },
      { id: 'spotted_snakehead', name: 'ปลาช่อนลายเสือ', icon: '🐟', rarity: 'uncommon', price: 110, minWeight: 1.2, maxWeight: 4.0 },
    ],
  },
  rare: {
    weight: 12,
    items: [
      { id: 'striped_catfish', name: 'ปลาสวาย', icon: '🐋', rarity: 'rare', price: 150, minWeight: 2.0, maxWeight: 8.5 },
      { id: 'koi', name: 'ปลาคาร์ป', icon: '🎏', rarity: 'rare', price: 200, minWeight: 1.2, maxWeight: 5.5 },
      { id: 'giant_gourami', name: 'ปลาแรด', icon: '🐡', rarity: 'rare', price: 180, minWeight: 1.5, maxWeight: 4.8 },
      { id: 'kohaku_koi', name: 'ปลาคาร์ปโคอิ', icon: '🎏', rarity: 'rare', price: 260, minWeight: 1.5, maxWeight: 6.0 },
      { id: 'sturgeon', name: 'ปลาสเตอร์เจียน', icon: '🦈', rarity: 'rare', price: 310, minWeight: 3.0, maxWeight: 12.0 },
      { id: 'pufferfish', name: 'ปลาปักเป้า', icon: '🐡', rarity: 'rare', price: 190, minWeight: 0.4, maxWeight: 1.8 },
      { id: 'mini_stingray', name: 'ปลากระเบนจิ๋ว', icon: '🛸', rarity: 'rare', price: 240, minWeight: 1.0, maxWeight: 4.5 },
    ],
  },
  legendary: {
    weight: 3.2,
    items: [
      { id: 'mekong_giant', name: 'ปลาบึก', icon: '🐳', rarity: 'legendary', price: 500, minWeight: 15, maxWeight: 65 },
      { id: 'naga_fish', name: 'ปลาพญานาค', icon: '🐉', rarity: 'legendary', price: 1000, minWeight: 8, maxWeight: 28 },
      { id: 'golden_arowana', name: 'ปลามังกรทอง (อโรวาน่า)', icon: '🐉', rarity: 'legendary', price: 750, minWeight: 2.5, maxWeight: 9.0 },
      { id: 'emperor_koi', name: 'ปลาคราฟจักรพรรดิ', icon: '🎏', rarity: 'legendary', price: 900, minWeight: 3.0, maxWeight: 10.5 },
    ],
  },
  trash: {
    weight: 4,
    items: [
      { id: 'old_boot', name: 'รองเท้าเก่า', icon: '🥾', rarity: 'trash', price: 2, minWeight: 0.4, maxWeight: 0.9 },
      { id: 'seaweed', name: 'สาหร่าย', icon: '🌿', rarity: 'trash', price: 1, minWeight: 0.1, maxWeight: 0.4 },
    ],
  },
}

// Ultra-rare special crocodile catch (~0.8% chance, lower than normal legendary)
export const CROCODILE_DEF: FishDef = {
  id: 'crocodile',
  name: 'จระเข้',
  icon: '🐊',
  rarity: 'legendary',
  price: 1400,
  minWeight: 35,
  maxWeight: 120,
}

const CROCODILE_CHANCE = 0.008

const ALL_FISH_LIST: FishDef[] = [
  ...FISH_TABLE.common.items,
  ...FISH_TABLE.uncommon.items,
  ...FISH_TABLE.rare.items,
  ...FISH_TABLE.legendary.items,
  CROCODILE_DEF,
]

const ALL_CATCH_LIST: FishDef[] = [...ALL_FISH_LIST, ...FISH_TABLE.trash.items]

const FISH_ID_SET = new Set<string>(ALL_FISH_LIST.map((f) => f.id))

export function getFishDef(id: string): FishDef | undefined {
  return ALL_FISH_LIST.find((f) => f.id === id)
}

export function getCatchDef(id: string): FishDef | undefined {
  return ALL_CATCH_LIST.find((f) => f.id === id)
}

export function isFishItemId(id: string | null | undefined): boolean {
  return Boolean(id && FISH_ID_SET.has(id))
}

const TOTAL_RARITY_WEIGHT = Object.values(FISH_TABLE).reduce((sum, entry) => sum + entry.weight, 0)

export function rollCatch(): CatchResult {
  if (Math.random() < CROCODILE_CHANCE) {
    const rawWeight =
      CROCODILE_DEF.minWeight +
      Math.random() * (CROCODILE_DEF.maxWeight - CROCODILE_DEF.minWeight)
    return {
      item: CROCODILE_DEF,
      weight: Math.round(rawWeight * 100) / 100,
      timestamp: Date.now(),
    }
  }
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

export function readFishCount(): number {
  try {
    const raw = window.localStorage.getItem(FISH_COUNT_STORAGE_KEY)
    if (raw === null) return 0
    const n = Number(raw)
    if (!Number.isFinite(n) || n < 0) return 0
    return Math.floor(n)
  } catch {
    return 0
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

function readHeldItem(inventory: InventoryItem[]): string | null {
  try {
    const raw = window.localStorage.getItem(HELD_ITEM_STORAGE_KEY)
    if (!raw) return null
    if (inventory.some((i) => i.id === raw && i.quantity > 0)) return raw
    return null
  } catch {
    return null
  }
}

export interface EconomyState {
  money: number
  fishCount: number
  inventory: InventoryItem[]
  hasFishingRod: boolean
  isHoldingRod: boolean
  rodColor: string
  heldItemId: string | null
  inventoryOpen: boolean
  fishShopOpen: boolean
  giftShopOpen: boolean
  lastCatch: CatchResult | null
  giftNotice: string | null
  fishingStatus: 'idle' | 'casting'
}

const initialInventory = readInventory()
const initialHeldItem = readHeldItem(initialInventory)

export const economyState: EconomyState = {
  money: readMoney(),
  fishCount: readFishCount(),
  inventory: initialInventory,
  hasFishingRod: readBool(ROD_STORAGE_KEY),
  isHoldingRod: initialHeldItem ? false : readBool(HOLD_ROD_STORAGE_KEY),
  rodColor: readRodColor(),
  heldItemId: initialHeldItem,
  inventoryOpen: false,
  fishShopOpen: false,
  giftShopOpen: false,
  lastCatch: null,
  giftNotice: null,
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
  economyState.heldItemId = null
  writeStorage(ROD_STORAGE_KEY, 'true')
  writeStorage(HOLD_ROD_STORAGE_KEY, 'true')
  writeStorage(HELD_ITEM_STORAGE_KEY, '')
  notify()
}

export function setRodColor(color: string) {
  const safe = sanitizeRodColor(color)
  if (economyState.rodColor === safe) return
  economyState.rodColor = safe
  writeStorage(ROD_COLOR_STORAGE_KEY, safe)
  notify()
}

export function toggleHoldRod() {
  if (!economyState.hasFishingRod) return
  economyState.isHoldingRod = !economyState.isHoldingRod
  if (economyState.isHoldingRod) {
    economyState.heldItemId = null
    writeStorage(HELD_ITEM_STORAGE_KEY, '')
  }
  writeStorage(HOLD_ROD_STORAGE_KEY, economyState.isHoldingRod ? 'true' : 'false')
  notify()
}

export function toggleHoldItem(itemId: string) {
  const owned = economyState.inventory.find((i) => i.id === itemId && i.quantity > 0)
  if (!owned) return
  if (economyState.heldItemId === itemId) {
    economyState.heldItemId = null
    writeStorage(HELD_ITEM_STORAGE_KEY, '')
  } else {
    economyState.heldItemId = itemId
    economyState.isHoldingRod = false
    writeStorage(HOLD_ROD_STORAGE_KEY, 'false')
    writeStorage(HELD_ITEM_STORAGE_KEY, itemId)
  }
  notify()
}

export const toggleHoldGift = toggleHoldItem

export function setInventoryOpen(open: boolean) {
  economyState.inventoryOpen = open
  if (open) {
    economyState.fishShopOpen = false
    economyState.giftShopOpen = false
  }
  notify()
}

export function setFishShopOpen(open: boolean) {
  economyState.fishShopOpen = open
  if (open) {
    economyState.inventoryOpen = false
    economyState.giftShopOpen = false
  }
  notify()
}

export function setGiftShopOpen(open: boolean) {
  economyState.giftShopOpen = open
  if (open) {
    economyState.inventoryOpen = false
    economyState.fishShopOpen = false
  }
  notify()
}

let giftNoticeTimer: number | null = null
export function showGiftNotice(text: string) {
  economyState.giftNotice = text
  notify()
  if (giftNoticeTimer !== null) window.clearTimeout(giftNoticeTimer)
  giftNoticeTimer = window.setTimeout(() => {
    economyState.giftNotice = null
    giftNoticeTimer = null
    notify()
  }, 3400)
}

export function clearGiftNotice() {
  if (!economyState.giftNotice) return
  economyState.giftNotice = null
  notify()
}

export function clearHeldItemOnly() {
  if (!economyState.heldItemId) return
  economyState.heldItemId = null
  writeStorage(HELD_ITEM_STORAGE_KEY, '')
  notify()
}

export function deleteInventoryItem(itemId: string): boolean {
  const idx = economyState.inventory.findIndex((i) => i.id === itemId)
  if (idx === -1) return false
  const next = [...economyState.inventory]
  next.splice(idx, 1)
  economyState.inventory = next
  if (economyState.heldItemId === itemId) {
    economyState.heldItemId = null
    writeStorage(HELD_ITEM_STORAGE_KEY, '')
  }
  writeStorage(INVENTORY_STORAGE_KEY, JSON.stringify(next))
  notify()
  return true
}

export function addSecretGiftToInventory(itemId: string): { ok: boolean; message: string } {
  const gift = getGiftDef(itemId)
  if (!gift) return { ok: false, message: 'ไม่พบไอเทมนี้' }
  const existing = economyState.inventory.find((i) => i.id === gift.id)
  if (!existing && economyState.inventory.length >= INVENTORY_MAX_SLOTS) {
    return { ok: false, message: `กระเป๋าเต็มแล้ว (${INVENTORY_MAX_SLOTS}/${INVENTORY_MAX_SLOTS} ช่อง)` }
  }
  if (existing) {
    existing.quantity += 1
    existing.category = 'gift'
  } else {
    economyState.inventory = [
      ...economyState.inventory,
      {
        id: gift.id,
        name: gift.name,
        icon: gift.icon,
        rarity: 'legendary',
        price: 0,
        quantity: 1,
        category: 'gift',
      },
    ]
  }
  economyState.heldItemId = gift.id
  economyState.isHoldingRod = false
  writeStorage(INVENTORY_STORAGE_KEY, JSON.stringify(economyState.inventory))
  writeStorage(HOLD_ROD_STORAGE_KEY, 'false')
  writeStorage(HELD_ITEM_STORAGE_KEY, gift.id)
  notify()
  return { ok: true, message: `เพิ่ม ${gift.name} เข้ากระเป๋า (แท็บของขวัญ) และถือในมือแล้ว` }
}

export function buyGiftItem(giftId: string): { ok: boolean; message: string } {
  const gift = getGiftDef(giftId)
  if (!gift || gift.shopHidden || gift.obtainableOnlyByCommand) {
    return { ok: false, message: 'ไม่พบสินค้านี้' }
  }
  if (economyState.money < gift.price) {
    return { ok: false, message: 'เงินไม่พอ ลองไปตกปลาขายก่อนนะ!' }
  }
  const existing = economyState.inventory.find((i) => i.id === gift.id)
  if (!existing && economyState.inventory.length >= INVENTORY_MAX_SLOTS) {
    return { ok: false, message: `กระเป๋าเต็มแล้ว (${INVENTORY_MAX_SLOTS}/${INVENTORY_MAX_SLOTS} ช่อง)` }
  }

  economyState.money -= gift.price
  if (existing) {
    existing.quantity += 1
    existing.category = 'gift'
  } else {
    economyState.inventory = [
      ...economyState.inventory,
      {
        id: gift.id,
        name: gift.name,
        icon: gift.icon,
        rarity: 'uncommon',
        price: gift.price,
        quantity: 1,
        category: 'gift',
      },
    ]
  }
  writeStorage(MONEY_STORAGE_KEY, String(economyState.money))
  writeStorage(INVENTORY_STORAGE_KEY, JSON.stringify(economyState.inventory))
  notify()
  return { ok: true, message: `ซื้อ ${gift.name} เรียบร้อย! (-${gift.price} ฿)` }
}

export function consumeGiftForGiving(itemId: string): boolean {
  const idx = economyState.inventory.findIndex((i) => i.id === itemId && i.quantity > 0)
  if (idx === -1) return false
  const next = [...economyState.inventory]
  if (next[idx].quantity <= 1) {
    next.splice(idx, 1)
  } else {
    next[idx] = { ...next[idx], quantity: next[idx].quantity - 1 }
  }
  economyState.inventory = next
  economyState.heldItemId = null
  writeStorage(INVENTORY_STORAGE_KEY, JSON.stringify(next))
  writeStorage(HELD_ITEM_STORAGE_KEY, '')
  notify()
  return true
}

export function receiveGiftItem(itemId: string, itemName: string, fromName: string) {
  const gift = getGiftDef(itemId)
  const existing = economyState.inventory.find((i) => i.id === itemId)
  if (existing) {
    existing.quantity += 1
    existing.category = 'gift'
  } else {
    // Allow appending even if at 20 slots so gifts from other players are never lost
    economyState.inventory = [
      ...economyState.inventory,
      {
        id: itemId,
        name: gift?.name ?? itemName,
        icon: gift?.icon ?? '🎁',
        rarity: gift?.isSpecial ? 'legendary' : 'uncommon',
        price: gift?.price ?? 0,
        quantity: 1,
        category: 'gift',
      },
    ]
  }
  // Equip the received gift immediately and put away fishing rod
  economyState.heldItemId = itemId
  economyState.isHoldingRod = false
  writeStorage(INVENTORY_STORAGE_KEY, JSON.stringify(economyState.inventory))
  writeStorage(HOLD_ROD_STORAGE_KEY, 'false')
  writeStorage(HELD_ITEM_STORAGE_KEY, itemId)
  showGiftNotice(`🎁 ${fromName} มอบ ${gift?.name ?? itemName} ให้คุณ!`)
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
  economyState.fishCount = Math.max(0, Math.floor(economyState.fishCount)) + 1
  economyState.lastCatch = result
  writeStorage(FISH_COUNT_STORAGE_KEY, String(economyState.fishCount))
  writeStorage(INVENTORY_STORAGE_KEY, JSON.stringify(economyState.inventory))
  notify()
  return true
}

export function sellInventoryItem(itemId: string, sellQty = 1): number {
  const idx = economyState.inventory.findIndex((i) => i.id === itemId)
  if (idx === -1) return 0
  const item = economyState.inventory[idx]
  if (item.category === 'gift' || getGiftDef(item.id)) return 0
  const qty = Math.min(item.quantity, Math.max(1, sellQty))
  const earned = qty * item.price

  const next = [...economyState.inventory]
  const remainingQty = item.quantity - qty
  if (remainingQty <= 0) {
    next.splice(idx, 1)
    if (economyState.heldItemId === itemId) {
      economyState.heldItemId = null
      writeStorage(HELD_ITEM_STORAGE_KEY, '')
    }
  } else {
    next[idx] = { ...item, quantity: remainingQty }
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
  const remaining: InventoryItem[] = []
  for (const item of economyState.inventory) {
    if (item.category === 'gift' || getGiftDef(item.id)) {
      remaining.push(item)
    } else {
      total += item.price * item.quantity
    }
  }
  if (total <= 0) return 0
  economyState.inventory = remaining
  if (isFishItemId(economyState.heldItemId)) {
    economyState.heldItemId = null
    writeStorage(HELD_ITEM_STORAGE_KEY, '')
  }
  economyState.money = Math.max(0, economyState.money + total)
  writeStorage(INVENTORY_STORAGE_KEY, JSON.stringify(remaining))
  writeStorage(MONEY_STORAGE_KEY, String(economyState.money))
  notify()
  return total
}
