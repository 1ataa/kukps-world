import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { ExternalLink, Megaphone, Sparkles, X } from 'lucide-react'
import { localPlayerState, setVirtualMoveInput } from '../hooks/usePlayerSync'

export type NoticeBoardId = 'community' | 'peanuts'

interface BoardConfig {
  id: NoticeBoardId
  pos: [number, number, number]
  rotY: number
  shortTitle: string
  badgeText: string
  accentColor: string
}

const BOARDS: BoardConfig[] = [
  {
    id: 'community',
    pos: [-3.0, 0, 31.2],
    rotY: Math.PI,
    shortTitle: 'KU KPS World',
    badgeText: 'ป้ายแนะนำคอมมูนิตี้',
    accentColor: '#059669',
  },
  {
    id: 'peanuts',
    pos: [2.4, 0, 31.2],
    rotY: Math.PI,
    shortTitle: 'Peanuts 🥜',
    badgeText: 'รู้จัก Peanuts',
    accentColor: '#d97706',
  },
]

let openBoardId: NoticeBoardId | null = null
const boardListeners = new Set<(id: NoticeBoardId | null) => void>()

function setOpenBoard(id: NoticeBoardId | null) {
  openBoardId = id
  if (id) setVirtualMoveInput(0, 0)
  boardListeners.forEach((fn) => fn(id))
}

export function NoticeBoardsScene() {
  const [nearestId, setNearestId] = useState<NoticeBoardId | null>(null)
  const nearestRef = useRef<NoticeBoardId | null>(null)

  useFrame(() => {
    let closest: NoticeBoardId | null = null
    let bestDist = 3.2
    for (const board of BOARDS) {
      const dx = localPlayerState.x - board.pos[0]
      const dz = localPlayerState.z - board.pos[2]
      const dist = Math.hypot(dx, dz)
      if (dist < bestDist) {
        bestDist = dist
        closest = board.id
      }
    }
    if (closest !== nearestRef.current) {
      nearestRef.current = closest
      setNearestId(closest)
    }
  })

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.code === 'KeyE' && nearestRef.current) {
        setOpenBoard(openBoardId === nearestRef.current ? null : nearestRef.current)
      } else if (e.code === 'Escape' && openBoardId) {
        setOpenBoard(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <group>
      {BOARDS.map((board) => {
        const isNear = nearestId === board.id
        return (
          <group
            key={board.id}
            position={board.pos}
            rotation={[0, board.rotY, 0]}
            onClick={(e) => {
              e.stopPropagation()
              setOpenBoard(board.id)
            }}
          >
            {/* Wooden posts */}
            <mesh position={[-1.05, 1.15, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.16, 2.3, 0.16]} />
              <meshStandardMaterial color="#8f6b50" roughness={0.9} flatShading />
            </mesh>
            <mesh position={[1.05, 1.15, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.16, 2.3, 0.16]} />
              <meshStandardMaterial color="#8f6b50" roughness={0.9} flatShading />
            </mesh>

            {/* Green outer frame */}
            <mesh position={[0, 1.65, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.5, 1.48, 0.14]} />
              <meshStandardMaterial color="#059669" roughness={0.82} flatShading />
            </mesh>

            {/* Cream/white inner board panel */}
            <mesh position={[0, 1.65, 0.02]} castShadow receiveShadow>
              <boxGeometry args={[2.24, 1.24, 0.13]} />
              <meshStandardMaterial color="#fffcf7" roughness={0.9} flatShading />
            </mesh>

            {/* Decorative header strip & text lines on front face */}
            <mesh position={[0, 2.02, 0.095]}>
              <boxGeometry args={[1.9, 0.16, 0.02]} />
              <meshStandardMaterial color={board.accentColor} roughness={0.75} />
            </mesh>
            <mesh position={[-0.1, 1.72, 0.095]}>
              <boxGeometry args={[1.65, 0.08, 0.015]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
            </mesh>
            <mesh position={[-0.22, 1.52, 0.095]}>
              <boxGeometry args={[1.4, 0.08, 0.015]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
            </mesh>
            <mesh position={[-0.35, 1.32, 0.095]}>
              <boxGeometry args={[1.1, 0.08, 0.015]} />
              <meshStandardMaterial color="#d1fae5" roughness={0.9} />
            </mesh>

            {/* Little wooden roof cap */}
            <mesh position={[0, 2.48, 0]} castShadow>
              <boxGeometry args={[2.76, 0.16, 0.44]} />
              <meshStandardMaterial color="#a67c52" roughness={0.88} flatShading />
            </mesh>

            {/* Clickable floating label */}
            <Html
              position={[0, 2.95, 0]}
              center
              distanceFactor={11}
              occlude={false}
              zIndexRange={[85, 0]}
              style={{ pointerEvents: 'auto', userSelect: 'none', WebkitUserSelect: 'none' }}
            >
              <div
                role="button"
                tabIndex={0}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation()
                  setOpenBoard(board.id)
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '4px 11px',
                  borderRadius: 999,
                  background: isNear ? 'rgba(236, 253, 245, 0.96)' : 'rgba(255, 252, 248, 0.92)',
                  border: `1.5px solid ${isNear ? '#059669' : 'rgba(5, 150, 105, 0.4)'}`,
                  color: '#047857',
                  fontSize: 12,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.14)',
                  pointerEvents: 'auto',
                  cursor: 'pointer',
                }}
              >
                <span>{isNear ? '[E] ' : ''}{board.badgeText}</span>
              </div>
            </Html>
          </group>
        )
      })}
    </group>
  )
}

export function NoticeBoardModal() {
  const [activeBoard, setActiveBoard] = useState<NoticeBoardId | null>(openBoardId)

  useEffect(() => {
    const onChange = (id: NoticeBoardId | null) => setActiveBoard(id)
    boardListeners.add(onChange)
    return () => {
      boardListeners.delete(onChange)
    }
  }, [])

  if (!activeBoard) return null

  const isCommunity = activeBoard === 'community'

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(15, 23, 42, 0.36)',
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={() => setOpenBoard(null)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(380px, calc(100vw - 32px))',
          padding: 20,
          borderRadius: 20,
          background: 'rgba(255, 252, 248, 0.97)',
          border: '1.5px solid rgba(16, 185, 129, 0.4)',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.22)',
          color: '#1f2937',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                background: isCommunity ? '#ecfdf5' : '#fef3c7',
                color: isCommunity ? '#059669' : '#d97706',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {isCommunity ? <Megaphone size={18} /> : <Sparkles size={18} />}
            </span>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#065f46' }}>
                {isCommunity ? 'ป้ายแนะนำคอมมูนิตี้' : 'Peanuts 🥜'}
              </div>
              <div style={{ fontSize: 11, color: '#6b7280', fontWeight: 600 }}>
                {isCommunity ? 'KU KPS World Community' : 'พื้นที่ปลอดภัยสำหรับชาว มก.'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpenBoard(null)}
            aria-label="ปิด"
            style={{
              width: 30,
              height: 30,
              borderRadius: '50%',
              border: 'none',
              background: 'rgba(0,0,0,0.07)',
              color: '#374151',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {isCommunity ? (
          <div style={{ fontSize: 14, lineHeight: 1.65, color: '#374151' }}>
            <p style={{ margin: '0 0 12px' }}>
              ยินดีต้อนรับสู่ <strong>KU KPS World</strong> คอมมูนิตี้ 3D สบายๆ สำหรับหาเพื่อนคุย
              นั่งชิล เล่นเกม หรือเปิดไมค์เม้าท์มอยแก้เหงา แวะมาพักผ่อนหลังเลิกเรียนได้เลย
            </p>
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: '#ecfdf5',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                fontSize: 12,
                color: '#065f46',
              }}
            >
              💡 เคล็ดลับ: แตะหรือคลิกที่ม้านั่ง เสื่อ ชิงช้า ม้าหมุน โต๊ะเกม หรือน้องช้างเพื่อโต้ตอบได้ทันที!
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 14, lineHeight: 1.65, color: '#374151' }}>
            <p style={{ margin: '0 0 16px' }}>
              <strong>Peanuts</strong> — พื้นที่หาคู่และหาเพื่อนที่ปลอดภัย รู้ตัวตนก่อนเจอหน้าจริง
              (รองรับการยืนยันตัวตนด้วยอีเมล <code>@ku.th</code>)
            </p>
            <a
              href="https://peanuts-app-two.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                width: '100%',
                padding: '11px 16px',
                borderRadius: 12,
                background: '#059669',
                color: '#ffffff',
                fontSize: 14,
                fontWeight: 700,
                textDecoration: 'none',
                boxShadow: '0 6px 16px rgba(5, 150, 105, 0.28)',
              }}
            >
              <span>ไปยัง Peanuts</span>
              <ExternalLink size={16} />
            </a>
          </div>
        )}
      </div>
    </div>
  )
}
