import { useEffect, useState } from 'react'
import { Shirt, Shuffle, X } from 'lucide-react'
import {
  localPlayerState,
  setLocalAvatar,
  setWardrobeOpen,
  subscribeLocalUi,
  type AvatarConfig,
  type BottomStyle,
  type GlassesStyle,
  type HairStyle,
  type HatStyle,
  type ShirtStyle,
} from '../hooks/usePlayerSync'

type WardrobeTab = 'hair' | 'head' | 'top' | 'bottom' | 'skin'

const TABS: Array<{ id: WardrobeTab; label: string }> = [
  { id: 'hair', label: 'ผม' },
  { id: 'head', label: 'หัว' },
  { id: 'top', label: 'เสื้อ' },
  { id: 'bottom', label: 'ล่าง' },
  { id: 'skin', label: 'สีผิว' },
]

const SKIN_COLORS = ['#ffdfc4', '#f3c69f', '#e0ab80', '#c68b59', '#8d5a3b', '#6b4228']
const HAIR_COLORS = [
  '#1f2937',
  '#47362e',
  '#8f5d38',
  '#d4a359',
  '#f08cae',
  '#b48ce2',
  '#6b9ed4',
  '#9ca3af',
  '#9f1239',
]
const HAT_COLORS = [
  '#059669',
  '#f472b6',
  '#f5e6c8',
  '#1f2937',
  '#e07a5f',
  '#60a5fa',
  '#a78bfa',
  '#facc15',
]
const SHIRT_COLORS = [
  '#fdfaf4',
  '#9be2b8',
  '#9ec5fe',
  '#f7b2c4',
  '#fde08d',
  '#c7b8ea',
  '#4b5563',
  '#1f2937',
]
const TIE_COLORS = ['#4c8c64', '#065f46', '#1f2937', '#be123c', '#2563eb', '#d97706', '#ec4899']
const PANTS_COLORS = [
  '#4e5e6e',
  '#1f2937',
  '#7b6149',
  '#6e8a6b',
  '#a4b3c6',
  '#c97b84',
  '#f5d0fe',
  '#f8fafc',
]
const SHOES_COLORS = ['#3f3a36', '#ffffff', '#059669', '#dc2626', '#2563eb', '#f472b6', '#d97706']
const BAG_COLORS = ['none', '#f09bb6', '#89b8e6', '#f4b96c', '#9cd198', '#c6a4e8', '#374151']

const HAIR_STYLES: Array<{ id: HairStyle; label: string }> = [
  { id: 'short', label: 'ผมสั้น' },
  { id: 'bob', label: 'ผมบ๊อบ' },
  { id: 'long', label: 'ยาวตรง' },
  { id: 'ponytail', label: 'หางม้า' },
  { id: 'twintails', label: 'ทวินเทล' },
  { id: 'bun', label: 'ดังโงะ' },
  { id: 'spiky', label: 'ผมตั้ง' },
  { id: 'bald', label: 'ไม่มี' },
]

const HAT_STYLES: Array<{ id: HatStyle; label: string }> = [
  { id: 'none', label: 'ไม่มี' },
  { id: 'cap', label: 'หมวกแก๊ป' },
  { id: 'bucket', label: 'บัคเก็ต' },
  { id: 'beanie', label: 'ไหมพรม' },
  { id: 'bow', label: 'โบว์ติดผม' },
  { id: 'crown', label: 'มงกุฎ' },
]

const GLASSES_STYLES: Array<{ id: GlassesStyle; label: string }> = [
  { id: 'none', label: 'ไม่มี' },
  { id: 'round', label: 'กลม' },
  { id: 'square', label: 'เหลี่ยม' },
  { id: 'sunglasses', label: 'กันแดด' },
]

const SHIRT_STYLES: Array<{ id: ShirtStyle; label: string }> = [
  { id: 'uniform', label: 'เสื้อนิสิต/เชิ้ต' },
  { id: 'tshirt', label: 'เสื้อยืดคอกลม' },
  { id: 'hoodie', label: 'เสื้อฮู้ด' },
]

const BOTTOM_STYLES: Array<{ id: BottomStyle; label: string }> = [
  { id: 'pants', label: 'กางเกงขายาว' },
  { id: 'shorts', label: 'กางเกงขาสั้น' },
  { id: 'skirt', label: 'กระโปรง' },
]

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

export default function WardrobeModal() {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<WardrobeTab>('hair')
  const [avatar, setAvatar] = useState<AvatarConfig>(() => localPlayerState.avatar)

  useEffect(() => {
    setWardrobeOpen(open)
    return () => {
      setWardrobeOpen(false)
    }
  }, [open])

  useEffect(() => {
    return subscribeLocalUi(() => {
      setAvatar(localPlayerState.avatar)
    })
  }, [])

  const update = (partial: Partial<AvatarConfig>) => {
    setLocalAvatar(partial)
  }

  const randomize = () => {
    update({
      skin: pick(SKIN_COLORS),
      hairColor: pick(HAIR_COLORS),
      hairStyle: pick(HAIR_STYLES).id,
      shirt: pick(SHIRT_COLORS),
      shirtStyle: pick(SHIRT_STYLES).id,
      showTie: Math.random() > 0.45,
      tieColor: pick(TIE_COLORS),
      pants: pick(PANTS_COLORS),
      bottomStyle: pick(BOTTOM_STYLES).id,
      shoes: pick(SHOES_COLORS),
      bag: pick(BAG_COLORS),
      hat: pick(HAT_STYLES).id,
      hatColor: pick(HAT_COLORS),
      glasses: pick(GLASSES_STYLES).id,
    })
  }

  const swatches = (colors: string[], selected: string, onSelect: (c: string) => void) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {colors.map((c) => {
        const active = selected === c
        return (
          <button
            key={c}
            type="button"
            onClick={() => onSelect(c)}
            aria-label={c}
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              border: active ? '2.5px solid #059669' : '1px solid rgba(0,0,0,0.18)',
              background: c === 'none' ? '#ffffff' : c,
              color: '#9ca3af',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
              padding: 0,
              boxShadow: active ? '0 0 0 2px rgba(16,185,129,0.28)' : 'none',
            }}
          >
            {c === 'none' ? '×' : ''}
          </button>
        )
      })}
    </div>
  )

  const pills = <T extends string>(
    items: Array<{ id: T; label: string }>,
    selected: T,
    onSelect: (id: T) => void,
  ) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
      {items.map((item) => {
        const active = selected === item.id
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            style={{
              padding: '5px 10px',
              borderRadius: 999,
              border: active ? '1.5px solid #059669' : '1px solid rgba(0,0,0,0.12)',
              background: active ? '#ecfdf5' : 'rgba(255,255,255,0.88)',
              color: active ? '#047857' : '#374151',
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )

  const labelStyle: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 700,
    color: '#374151',
    marginBottom: 5,
  }

  return (
    <div className="wardrobe-hud">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        style={{
          height: 36,
          padding: '0 12px',
          borderRadius: 999,
          border: open ? '1.5px solid #dc2626' : '1px solid rgba(16, 185, 129, 0.45)',
          background: open ? 'rgba(254, 242, 242, 0.94)' : 'rgba(255, 255, 255, 0.86)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          color: open ? '#b91c1c' : '#047857',
          fontSize: 12,
          fontWeight: 700,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          cursor: 'pointer',
          boxShadow: '0 6px 20px rgba(74, 110, 128, 0.14)',
        }}
      >
        {open ? <X size={15} /> : <Shirt size={15} />}
        {open ? 'ปิดแต่งตัว' : 'แต่งตัว'}
      </button>

      {open && (
        <div className="wardrobe-panel">
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#065f46' }}>แต่งตัวละคร</span>
            <button
              type="button"
              onClick={randomize}
              title="สุ่มชุด"
              style={{
                padding: '3px 9px',
                borderRadius: 999,
                border: '1px solid rgba(16,185,129,0.4)',
                background: '#ecfdf5',
                color: '#047857',
                fontSize: 11,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                cursor: 'pointer',
              }}
            >
              <Shuffle size={12} />
              สุ่ม
            </button>
          </div>

          {/* Category Tabs */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, 1fr)',
              gap: 4,
              padding: 3,
              borderRadius: 12,
              background: 'rgba(16, 185, 129, 0.09)',
            }}
          >
            {TABS.map((t) => {
              const active = tab === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  style={{
                    padding: '5px 2px',
                    borderRadius: 9,
                    border: 'none',
                    background: active ? '#059669' : 'transparent',
                    color: active ? '#ffffff' : '#374151',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {t.label}
                </button>
              )
            })}
          </div>

          {/* Tab Body */}
          {tab === 'hair' && (
            <>
              <div>
                <div style={labelStyle}>ทรงผม</div>
                {pills(HAIR_STYLES, avatar.hairStyle, (hairStyle) => update({ hairStyle }))}
              </div>
              <div>
                <div style={labelStyle}>สีผม</div>
                {swatches(HAIR_COLORS, avatar.hairColor, (hairColor) => update({ hairColor }))}
              </div>
            </>
          )}

          {tab === 'head' && (
            <>
              <div>
                <div style={labelStyle}>หมวก / เครื่องประดับหัว</div>
                {pills(HAT_STYLES, avatar.hat, (hat) => update({ hat }))}
              </div>
              {avatar.hat !== 'none' && avatar.hat !== 'crown' && (
                <div>
                  <div style={labelStyle}>สีหมวก / โบว์</div>
                  {swatches(HAT_COLORS, avatar.hatColor, (hatColor) => update({ hatColor }))}
                </div>
              )}
              <div>
                <div style={labelStyle}>แว่นตา</div>
                {pills(GLASSES_STYLES, avatar.glasses, (glasses) => update({ glasses }))}
              </div>
            </>
          )}

          {tab === 'top' && (
            <>
              <div>
                <div style={labelStyle}>แบบเสื้อ</div>
                {pills(SHIRT_STYLES, avatar.shirtStyle, (shirtStyle) => update({ shirtStyle }))}
              </div>
              <div>
                <div style={labelStyle}>สีเสื้อ</div>
                {swatches(SHIRT_COLORS, avatar.shirt, (shirt) => update({ shirt }))}
              </div>
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: avatar.showTie ? 6 : 0,
                  }}
                >
                  <span style={{ ...labelStyle, marginBottom: 0 }}>เนคไท</span>
                  <button
                    type="button"
                    onClick={() => update({ showTie: !avatar.showTie })}
                    style={{
                      padding: '3px 10px',
                      borderRadius: 999,
                      border: avatar.showTie
                        ? '1.5px solid #059669'
                        : '1px solid rgba(0,0,0,0.16)',
                      background: avatar.showTie ? '#ecfdf5' : '#f3f4f6',
                      color: avatar.showTie ? '#047857' : '#6b7280',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {avatar.showTie ? 'ใส่เนคไท ✓' : 'ถอดเนคไท'}
                  </button>
                </div>
                {avatar.showTie &&
                  swatches(TIE_COLORS, avatar.tieColor, (tieColor) => update({ tieColor }))}
              </div>
              <div>
                <div style={labelStyle}>กระเป๋า</div>
                {swatches(BAG_COLORS, avatar.bag, (bag) => update({ bag }))}
              </div>
            </>
          )}

          {tab === 'bottom' && (
            <>
              <div>
                <div style={labelStyle}>แบบท่อนล่าง</div>
                {pills(BOTTOM_STYLES, avatar.bottomStyle, (bottomStyle) =>
                  update({ bottomStyle }),
                )}
              </div>
              <div>
                <div style={labelStyle}>สีท่อนล่าง</div>
                {swatches(PANTS_COLORS, avatar.pants, (pants) => update({ pants }))}
              </div>
              <div>
                <div style={labelStyle}>สีรองเท้า</div>
                {swatches(SHOES_COLORS, avatar.shoes, (shoes) => update({ shoes }))}
              </div>
            </>
          )}

          {tab === 'skin' && (
            <div>
              <div style={labelStyle}>สีผิว</div>
              {swatches(SKIN_COLORS, avatar.skin, (skin) => update({ skin }))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
