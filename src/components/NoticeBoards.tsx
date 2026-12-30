import { useEffect, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import { ExternalLink, Megaphone, Share, Smartphone, Sparkles, X } from 'lucide-react'
import {
  localPlayerState,
  setVirtualMoveInput,
  useLocalOccupied,
} from '../hooks/usePlayerSync'
import { useAppSettings } from '../hooks/useAppSettings'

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

const BOARD_LABEL_RANGE = 9.0
const BOARD_INTERACT_RANGE = 3.2

export function NoticeBoardsScene() {
  const { isPhotoMode } = useAppSettings()
  const isOccupied = useLocalOccupied()
  const [nearestId, setNearestId] = useState<NoticeBoardId | null>(null)
  const [visibleIds, setVisibleIds] = useState<Record<NoticeBoardId, boolean>>({
    community: false,
    peanuts: false,
  })
  const nearestRef = useRef<NoticeBoardId | null>(null)

  useEffect(() => {
    const check = () => {
      let closest: NoticeBoardId | null = null
      let bestDist = BOARD_INTERACT_RANGE
      const nextVis: Record<NoticeBoardId, boolean> = {
        community: false,
        peanuts: false,
      }
      for (const board of BOARDS) {
        const dx = localPlayerState.x - board.pos[0]
        const dz = localPlayerState.z - board.pos[2]
        const dist = Math.hypot(dx, dz)
        nextVis[board.id] = dist <= BOARD_LABEL_RANGE
        if (dist <= bestDist) {
          bestDist = dist
          closest = board.id
        }
      }
      if (closest !== nearestRef.current) {
        nearestRef.current = closest
        setNearestId(closest)
      }
      setVisibleIds((prev) =>
        prev.community === nextVis.community && prev.peanuts === nextVis.peanuts
          ? prev
          : nextVis,
      )
    }
    check()
    const id = window.setInterval(check, 160)
    return () => window.clearInterval(id)
  }, [])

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

            {/* Clickable floating label (proximity-based) */}
            {!isPhotoMode && visibleIds[board.id] && (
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
                  className="scene-html-pill"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    setOpenBoard(board.id)
                  }}
                >
                  <span>{isNear && !isOccupied ? '[E] ' : ''}{board.badgeText}</span>
                </div>
              </Html>
            )}
          </group>
        )
      })}
    </group>
  )
}

function AndroidIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.523 15.341a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Zm-11.046 0a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Zm11.405-6.02 1.997-3.46a.416.416 0 0 0-.152-.567.416.416 0 0 0-.568.152l-2.022 3.503C15.59 8.244 13.853 7.85 12 7.85c-1.854 0-3.59.394-5.137 1.099L4.84 5.446a.416.416 0 0 0-.567-.152.416.416 0 0 0-.153.567l1.998 3.46C2.688 11.186.343 14.658 0 18.761h24c-.344-4.103-2.688-7.575-6.118-9.44Z" />
    </svg>
  )
}

function AppleIcon() {
  return (
    <svg width="16" height="18" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true">
      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
    </svg>
  )
}

export function NoticeBoardModal() {
  const [activeBoard, setActiveBoard] = useState<NoticeBoardId | null>(openBoardId)
  const [communityTab, setCommunityTab] = useState<'about' | 'pwa'>('about')

  useEffect(() => {
    const onChange = (id: NoticeBoardId | null) => {
      setActiveBoard(id)
      if (id === 'community') setCommunityTab('about')
    }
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
          <div style={{ fontSize: 13.5, lineHeight: 1.6, color: '#374151' }}>
            {/* Tabs: About / Add to Home Screen (PWA) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 6,
                padding: 4,
                borderRadius: 12,
                background: 'rgba(16, 185, 129, 0.1)',
                marginBottom: 14,
              }}
            >
              <button
                type="button"
                onClick={() => setCommunityTab('about')}
                style={{
                  padding: '6px 10px',
                  borderRadius: 9,
                  border: 'none',
                  background: communityTab === 'about' ? '#059669' : 'transparent',
                  color: communityTab === 'about' ? '#ffffff' : '#065f46',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                แนะนำคอมมูนิตี้
              </button>
              <button
                type="button"
                onClick={() => setCommunityTab('pwa')}
                style={{
                  padding: '6px 10px',
                  borderRadius: 9,
                  border: 'none',
                  background: communityTab === 'pwa' ? '#059669' : 'transparent',
                  color: communityTab === 'pwa' ? '#ffffff' : '#065f46',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                }}
              >
                <Smartphone size={13} />
                <span>เพิ่มไว้หน้าโฮม</span>
              </button>
            </div>

            {communityTab === 'about' ? (
              <>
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
                  💡 เคล็ดลับ: แตะหรือคลิกที่ม้านั่ง เสื่อ ชิงช้า ม้าหมุน โต๊ะเกม จุดตกปลา ร้านขายปลา หรือน้องช้างเพื่อโต้ตอบได้ทันที!
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div
                  style={{
                    padding: '8px 12px',
                    borderRadius: 12,
                    background: '#ecfdf5',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: '#065f46',
                    textAlign: 'center',
                  }}
                >
                  ✨ เล่นแบบเต็มจอ ไม่มีแถบเบราว์เซอร์กวนใจ
                </div>

                {/* Android (Chrome) */}
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: '#f8fafc',
                    border: '1px solid rgba(16, 185, 129, 0.28)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      fontWeight: 800,
                      color: '#047857',
                      marginBottom: 4,
                      fontSize: 13,
                    }}
                  >
                    <AndroidIcon />
                    <span>Android (Chrome)</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: '#374151', lineHeight: 1.55 }}>
                    เปิด <strong>Chrome</strong> → แตะ <strong>⠇</strong> (จุด 3 จุดมุมบน) → เลือก{' '}
                    <strong>&ldquo;เพิ่มลงในหน้าจอหลัก&rdquo;</strong> (Add to Home Screen) หรือ{' '}
                    <strong>&ldquo;ติดตั้งแอป&rdquo;</strong>
                  </div>
                </div>

                {/* iOS (Safari) */}
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: '#f8fafc',
                    border: '1px solid rgba(59, 130, 246, 0.28)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      fontWeight: 800,
                      color: '#1d4ed8',
                      marginBottom: 4,
                      fontSize: 13,
                    }}
                  >
                    <AppleIcon />
                    <span>iOS / iPadOS (Safari)</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: '#374151', lineHeight: 1.55 }}>
                    เปิด <strong>Safari</strong> → แตะปุ่มแชร์{' '}
                    <Share size={12} style={{ verticalAlign: 'middle' }} /> 📤 → เลื่อนลงเลือก{' '}
                    <strong>&ldquo;เพิ่มไปยังหน้าจอโฮม&rdquo;</strong> (Add to Home Screen)
                  </div>
                </div>
              </div>
            )}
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
