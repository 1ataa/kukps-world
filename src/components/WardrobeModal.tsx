import { useEffect, useState } from 'react'
import { Shirt, Shuffle, X } from 'lucide-react'
import {
  localPlayerState,
  setLocalAvatar,
  subscribeLocalUi,
  type AvatarConfig,
  type GlassesStyle,
  type HairStyle,
  type HatStyle,
} from '../hooks/usePlayerSync'

const SKIN_COLORS = ['#ffdfc4', '#f3c69f', '#e0ab80', '#c68b59', '#8d5a3b']
const HAIR_COLORS = ['#47362e', '#1f2937', '#8f5d38', '#d4a359', '#f08cae', '#6b9ed4']
const SHIRT_COLORS = ['#fdfaf4', '#9be2b8', '#9ec5fe', '#f7b2c4', '#fde08d', '#c7b8ea', '#4b5563']
const PANTS_COLORS = ['#4e5e6e', '#1f2937', '#7b6149', '#6e8a6b', '#a4b3c6', '#c97b84']
const SHOES_COLORS = ['#3f3a36', '#ffffff', '#059669', '#dc2626', '#2563eb', '#d97706']
const BAG_COLORS = ['none', '#f09bb6', '#89b8e6', '#f4b96c', '#9cd198', '#c6a4e8', '#374151']

const HAIR_STYLES: Array<{ id: HairStyle; label: string }> = [
  { id: 'short', label: 'สั้น' },
  { id: 'bob', label: 'บ็อบ' },
  { id: 'spiky', label: 'ตั้ง' },
  { id: 'bun', label: 'มวย' },
  { id: 'bald', label: 'ไม่มี' },
]

const HAT_STYLES: Array<{ id: HatStyle; label: string }> = [
  { id: 'none', label: 'ไม่มี' },
  { id: 'cap', label: 'แก๊ป' },
  { id: 'beanie', label: 'ไหมพรม' },
  { id: 'bucket', label: 'บักเก็ต' },
  { id: 'crown', label: 'มงกุฎ' },
]

const GLASSES_STYLES: Array<{ id: GlassesStyle; label: string }> = [
  { id: 'none', label: 'ไม่มี' },
  { id: 'round', label: 'กลม' },
  { id: 'square', label: 'เหลี่ยม' },
  { id: 'sunglasses', label: 'กันแดด' },
]

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

export default function WardrobeModal() {
  const [open, setOpen] = useState(false)
  const [avatar, setAvatar] = useState<AvatarConfig>(localPlayerState.avatar)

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
      pants: pick(PANTS_COLORS),
      shoes: pick(SHOES_COLORS),
      bag: pick(BAG_COLORS),
      hat: pick(HAT_STYLES).id,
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
              padding: '4px 9px',
              borderRadius: 999,
              border: active ? '1.5px solid #059669' : '1px solid rgba(0,0,0,0.12)',
              background: active ? '#ecfdf5' : 'rgba(255,255,255,0.85)',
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
    marginBottom: 4,
  }

  return (
    <div className="wardrobe-hud">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{
            height: 36,
            padding: '0 12px',
            borderRadius: 999,
            border: '1px solid rgba(16, 185, 129, 0.45)',
            background: 'rgba(255, 255, 255, 0.86)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            color: '#047857',
            fontSize: 12,
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            cursor: 'pointer',
            boxShadow: '0 6px 20px rgba(74, 110, 128, 0.14)',
          }}
        >
          <Shirt size={15} />
          แต่งตัว
        </button>
      ) : (
        <div
          style={{
            width: 'min(264px, calc(100vw - 24px))',
            maxHeight: '62vh',
            overflowY: 'auto',
            padding: 12,
            borderRadius: 16,
            background: 'rgba(255, 252, 248, 0.94)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.18)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#065f46' }}>แต่งตัวละคร</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={randomize}
                title="สุ่มชุด"
                style={{
                  padding: '3px 8px',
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
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="ปิด"
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  border: 'none',
                  background: 'rgba(0,0,0,0.06)',
                  color: '#374151',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <div>
            <div style={labelStyle}>สีผิว</div>
            {swatches(SKIN_COLORS, avatar.skin, (skin) => update({ skin }))}
          </div>
          <div>
            <div style={labelStyle}>ทรงผม</div>
            {pills(HAIR_STYLES, avatar.hairStyle, (hairStyle) => update({ hairStyle }))}
          </div>
          <div>
            <div style={labelStyle}>สีผม</div>
            {swatches(HAIR_COLORS, avatar.hairColor, (hairColor) => update({ hairColor }))}
          </div>
          <div>
            <div style={labelStyle}>หมวก</div>
            {pills(HAT_STYLES, avatar.hat, (hat) => update({ hat }))}
          </div>
          <div>
            <div style={labelStyle}>แว่นตา</div>
            {pills(GLASSES_STYLES, avatar.glasses, (glasses) => update({ glasses }))}
          </div>
          <div>
            <div style={labelStyle}>เสื้อ</div>
            {swatches(SHIRT_COLORS, avatar.shirt, (shirt) => update({ shirt }))}
          </div>
          <div>
            <div style={labelStyle}>กางเกง</div>
            {swatches(PANTS_COLORS, avatar.pants, (pants) => update({ pants }))}
          </div>
          <div>
            <div style={labelStyle}>กระเป๋า</div>
            {swatches(BAG_COLORS, avatar.bag, (bag) => update({ bag }))}
          </div>
          <div>
            <div style={labelStyle}>รองเท้า</div>
            {swatches(SHOES_COLORS, avatar.shoes, (shoes) => update({ shoes }))}
          </div>
        </div>
      )}
    </div>
  )
}
