import { useCallback, useEffect, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import { MessageSquareText, RefreshCw, Send, X } from 'lucide-react'
import * as THREE from 'three'
import {
  localPlayerState,
  setVirtualMoveInput,
  useLocalOccupied,
} from '../hooks/usePlayerSync'
import { useAppSettings } from '../hooks/useAppSettings'

export interface ChatBoardMessage {
  id: string
  author_name: string
  message: string
  is_owner?: boolean
  created_at: string
}

// Open plaza center between XO tables (x=-5.5, z=21.5/26.2) and Checkers tables (x=5.5, z=21.5/26.2)
const CHAT_BOARD_POS: [number, number, number] = [0, 0, 23.85]
const CHAT_BOARD_ROT_Y = 0
const CHAT_BOARD_LABEL_RANGE = 9.0
const CHAT_BOARD_INTERACT_RANGE = 3.2
const MAX_MESSAGES = 100
const MAX_MESSAGE_LEN = 200

const SUPABASE_URL = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '')
  .trim()
  .replace(/\/+$/, '')
const SUPABASE_ANON_KEY = (
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? ''
).trim()

const HAS_SUPABASE_CONFIG = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

// Module-level shared low-poly geometries & materials (no pointLight, zero useFrame, reused across mounts)
const BASE_LOWER_GEO = new THREE.CylinderGeometry(1.05, 1.18, 0.16, 8)
const BASE_UPPER_GEO = new THREE.CylinderGeometry(0.72, 0.86, 0.14, 8)
const PILLAR_GEO = new THREE.CylinderGeometry(0.18, 0.24, 0.92, 8)
const KIOSK_BODY_GEO = new THREE.BoxGeometry(2.16, 1.38, 0.22)
const SIDE_RAIL_GEO = new THREE.BoxGeometry(0.08, 1.44, 0.26)
const TOP_CAP_GEO = new THREE.BoxGeometry(2.28, 0.09, 0.28)
const SCREEN_GEO = new THREE.BoxGeometry(1.88, 1.12, 0.03)
const BUBBLE_ROW_LG_GEO = new THREE.BoxGeometry(1.22, 0.19, 0.02)
const BUBBLE_ROW_MD_GEO = new THREE.BoxGeometry(0.96, 0.16, 0.02)
const BUBBLE_ROW_SM_GEO = new THREE.BoxGeometry(1.08, 0.16, 0.02)
const ICON_STEM_GEO = new THREE.BoxGeometry(0.12, 0.16, 0.1)
const ICON_BUBBLE_GEO = new THREE.BoxGeometry(0.74, 0.44, 0.14)
const ICON_TAIL_GEO = new THREE.ConeGeometry(0.11, 0.18, 4)
const ICON_DOT_GEO = new THREE.BoxGeometry(0.075, 0.075, 0.16)

const STONE_BASE_MAT = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.9, flatShading: true })
const STONE_TRIM_MAT = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.86, flatShading: true })
const SLATE_DARK_MAT = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72, flatShading: true })
const SLATE_PILLAR_MAT = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.78, flatShading: true })
const ACCENT_SKY_MAT = new THREE.MeshStandardMaterial({
  color: '#38bdf8',
  emissive: '#0284c7',
  emissiveIntensity: 0.24,
  roughness: 0.48,
  flatShading: true,
})
const SCREEN_MAT = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.88 })
const BUBBLE_BLUE_MAT = new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.86 })
const BUBBLE_MINT_MAT = new THREE.MeshStandardMaterial({ color: '#bbf7d0', roughness: 0.86 })
const BUBBLE_WARM_MAT = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.86 })
const DOT_WHITE_MAT = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  emissive: '#e0f2fe',
  emissiveIntensity: 0.3,
  roughness: 0.4,
})

let chatBoardOpen = false
const openListeners = new Set<(open: boolean) => void>()

function setChatBoardOpen(open: boolean) {
  if (chatBoardOpen === open) return
  chatBoardOpen = open
  if (open) setVirtualMoveInput(0, 0)
  openListeners.forEach((fn) => fn(open))
}

function formatTimeShort(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  try {
    return d.toLocaleString('th-TH', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }
}

function isMissingTableError(status: number, bodyText: string): boolean {
  return (
    status === 404 ||
    bodyText.includes('PGRST205') ||
    /relation .* does not exist/i.test(bodyText) ||
    /could not find the table/i.test(bodyText)
  )
}

function buildRealtimeWsUrl(): string | null {
  if (!HAS_SUPABASE_CONFIG) return null
  const wsBase = SUPABASE_URL.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://')
  return `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(SUPABASE_ANON_KEY)}&vsn=1.0.0`
}

function buildSupabaseHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    ...extra,
  }
  // Only attach Authorization: Bearer for legacy JWT anon keys; sb_publishable_* keys use apikey header only
  if (SUPABASE_ANON_KEY.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`
  }
  return headers
}

export function ChatBoardScene() {
  const { isPhotoMode } = useAppSettings()
  const isOccupied = useLocalOccupied()
  const [visible, setVisible] = useState(false)
  const [isNear, setIsNear] = useState(false)
  const nearRef = useRef(false)

  useEffect(() => {
    const check = () => {
      const dist = Math.hypot(
        localPlayerState.x - CHAT_BOARD_POS[0],
        localPlayerState.z - CHAT_BOARD_POS[2],
      )
      const nextVis = dist <= CHAT_BOARD_LABEL_RANGE
      const nextNear = dist <= CHAT_BOARD_INTERACT_RANGE
      nearRef.current = nextNear
      setVisible((prev) => (prev === nextVis ? prev : nextVis))
      setIsNear((prev) => (prev === nextNear ? prev : nextNear))
    }
    check()
    const id = window.setInterval(check, 160)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.code === 'KeyE' && nearRef.current) {
        setChatBoardOpen(!chatBoardOpen)
      } else if (e.code === 'Escape' && chatBoardOpen) {
        setChatBoardOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <group
      position={CHAT_BOARD_POS}
      rotation={[0, CHAT_BOARD_ROT_Y, 0]}
      onClick={(e) => {
        e.stopPropagation()
        setChatBoardOpen(true)
      }}
    >
      {/* Stepped octagonal stone pedestal */}
      <mesh position={[0, 0.08, 0]} geometry={BASE_LOWER_GEO} material={STONE_BASE_MAT} castShadow receiveShadow />
      <mesh position={[0, 0.22, 0]} geometry={BASE_UPPER_GEO} material={STONE_TRIM_MAT} castShadow receiveShadow />

      {/* Central sleek slate pillar */}
      <mesh position={[0, 0.74, 0]} geometry={PILLAR_GEO} material={SLATE_PILLAR_MAT} castShadow receiveShadow />

      {/* Minimalist double-sided slate kiosk body + sky-blue accent rails */}
      <mesh position={[0, 1.82, 0]} geometry={KIOSK_BODY_GEO} material={SLATE_DARK_MAT} castShadow receiveShadow />
      <mesh position={[-1.09, 1.82, 0]} geometry={SIDE_RAIL_GEO} material={ACCENT_SKY_MAT} castShadow />
      <mesh position={[1.09, 1.82, 0]} geometry={SIDE_RAIL_GEO} material={ACCENT_SKY_MAT} castShadow />
      <mesh position={[0, 2.54, 0]} geometry={TOP_CAP_GEO} material={SLATE_PILLAR_MAT} castShadow />

      {/* Front & back clean message display screens */}
      <mesh position={[0, 1.82, 0.115]} geometry={SCREEN_GEO} material={SCREEN_MAT} />
      <mesh position={[0, 1.82, -0.115]} geometry={SCREEN_GEO} material={SCREEN_MAT} />

      {/* Decorative pastel chat feed bars on front (+Z) and back (-Z) */}
      <mesh position={[-0.22, 2.1, 0.135]} geometry={BUBBLE_ROW_LG_GEO} material={BUBBLE_BLUE_MAT} />
      <mesh position={[0.3, 1.82, 0.135]} geometry={BUBBLE_ROW_MD_GEO} material={BUBBLE_MINT_MAT} />
      <mesh position={[-0.18, 1.54, 0.135]} geometry={BUBBLE_ROW_SM_GEO} material={BUBBLE_WARM_MAT} />

      <mesh position={[0.22, 2.1, -0.135]} geometry={BUBBLE_ROW_LG_GEO} material={BUBBLE_BLUE_MAT} />
      <mesh position={[-0.3, 1.82, -0.135]} geometry={BUBBLE_ROW_MD_GEO} material={BUBBLE_MINT_MAT} />
      <mesh position={[0.18, 1.54, -0.135]} geometry={BUBBLE_ROW_SM_GEO} material={BUBBLE_WARM_MAT} />

      {/* Signature minimalist Speech-Bubble emblem perched on top */}
      <mesh position={[0, 2.66, 0]} geometry={ICON_STEM_GEO} material={SLATE_PILLAR_MAT} />
      <mesh position={[0, 2.94, 0]} geometry={ICON_BUBBLE_GEO} material={ACCENT_SKY_MAT} castShadow />
      <mesh
        position={[-0.18, 2.7, 0]}
        rotation={[0, 0, Math.PI]}
        geometry={ICON_TAIL_GEO}
        material={ACCENT_SKY_MAT}
      />
      <mesh position={[-0.17, 2.94, 0]} geometry={ICON_DOT_GEO} material={DOT_WHITE_MAT} />
      <mesh position={[0, 2.94, 0]} geometry={ICON_DOT_GEO} material={DOT_WHITE_MAT} />
      <mesh position={[0.17, 2.94, 0]} geometry={ICON_DOT_GEO} material={DOT_WHITE_MAT} />

      {/* Proximity floating pill (no backdrop-blur on 3D <Html>) */}
      {!isPhotoMode && visible && (
        <Html
          position={[0, 3.48, 0]}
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
              setChatBoardOpen(true)
            }}
          >
            <span>{isNear && !isOccupied ? '[E] ' : ''}บอร์ดแชทถาวร</span>
          </div>
        </Html>
      )}
    </group>
  )
}

export function ChatBoardModal() {
  const { isPhotoMode } = useAppSettings()
  const [open, setOpen] = useState(chatBoardOpen)
  const [messages, setMessages] = useState<ChatBoardMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [posting, setPosting] = useState(false)
  const [draft, setDraft] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [needsSetup, setNeedsSetup] = useState(!HAS_SUPABASE_CONFIG)
  const listEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const listener = (next: boolean) => setOpen(next)
    openListeners.add(listener)
    return () => {
      openListeners.delete(listener)
    }
  }, [])

  const upsertMessage = useCallback((incoming: ChatBoardMessage) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === incoming.id)) return prev
      const next = [...prev, incoming]
      next.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      return next.length > MAX_MESSAGES ? next.slice(next.length - MAX_MESSAGES) : next
    })
  }, [])

  const fetchMessages = useCallback(async () => {
    if (!HAS_SUPABASE_CONFIG) {
      setNeedsSetup(true)
      setErrorMsg(
        'ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY ใน .env (พร้อมรัน supabase/chat_board_messages.sql)',
      )
      return
    }
    setLoading(true)
    setErrorMsg(null)
    try {
      const url = `${SUPABASE_URL}/rest/v1/chat_board_messages?select=id,author_name,message,is_owner,created_at&order=created_at.desc&limit=${MAX_MESSAGES}`
      const res = await fetch(url, {
        headers: buildSupabaseHeaders(),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        if (isMissingTableError(res.status, text)) {
          setNeedsSetup(true)
          setErrorMsg(
            'ยังไม่ได้สร้างตาราง chat_board_messages ใน Supabase — กรุณารันไฟล์ supabase/chat_board_messages.sql ใน SQL Editor',
          )
          return
        }
        throw new Error(`โหลดข้อความไม่สำเร็จ (${res.status})`)
      }
      const rows = (await res.json()) as ChatBoardMessage[]
      const ordered = Array.isArray(rows) ? [...rows].reverse() : []
      setNeedsSetup(false)
      setMessages(ordered.slice(-MAX_MESSAGES))
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อบอร์ดแชทได้')
    } finally {
      setLoading(false)
    }
  }, [])

  // Fetch + subscribe to Supabase Realtime postgres_changes while modal is open
  useEffect(() => {
    if (!open || isPhotoMode) return
    void fetchMessages()

    const wsUrl = buildRealtimeWsUrl()
    if (!wsUrl) return

    let closed = false
    let ws: WebSocket | null = null
    let hbTimer: number | null = null
    let refCounter = 1

    try {
      ws = new WebSocket(wsUrl)
      ws.onopen = () => {
        if (closed || !ws) return
        ws.send(
          JSON.stringify({
            topic: 'realtime:public:chat_board_messages',
            event: 'phx_join',
            payload: {
              config: {
                postgres_changes: [
                  { event: 'INSERT', schema: 'public', table: 'chat_board_messages' },
                ],
              },
            },
            ref: String(refCounter++),
          }),
        )
        hbTimer = window.setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                topic: 'phoenix',
                event: 'heartbeat',
                payload: {},
                ref: String(refCounter++),
              }),
            )
          }
        }, 25000)
      }
      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as {
            event?: string
            payload?: { data?: { record?: Partial<ChatBoardMessage> } }
          }
          if (msg.event === 'postgres_changes') {
            const rec = msg.payload?.data?.record
            if (
              rec &&
              typeof rec.id === 'string' &&
              typeof rec.author_name === 'string' &&
              typeof rec.message === 'string' &&
              typeof rec.created_at === 'string'
            ) {
              upsertMessage({
                id: rec.id,
                author_name: rec.author_name,
                message: rec.message,
                is_owner: Boolean(rec.is_owner),
                created_at: rec.created_at,
              })
            }
          }
        } catch {
          // Ignore malformed realtime frames
        }
      }
    } catch {
      // Realtime optional fallback: manual refresh button still works
    }

    return () => {
      closed = true
      if (hbTimer !== null) window.clearInterval(hbTimer)
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close()
      }
    }
  }, [open, isPhotoMode, fetchMessages, upsertMessage])

  useEffect(() => {
    if (!open || isPhotoMode) return
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, open, isPhotoMode])

  const handleSubmit = async () => {
    const trimmed = draft.trim().slice(0, MAX_MESSAGE_LEN)
    if (!trimmed || posting) return
    // Keep slash commands local — never post /commands onto the public board
    if (trimmed.startsWith('/')) {
      setDraft('')
      setErrorMsg('คำสั่งที่ขึ้นต้นด้วย / ใช้ได้เฉพาะในช่องแชทหลัก')
      return
    }
    if (!HAS_SUPABASE_CONFIG) {
      setNeedsSetup(true)
      setErrorMsg(
        'ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY จึงยังโพสต์ไม่ได้',
      )
      return
    }

    setPosting(true)
    setErrorMsg(null)
    try {
      const author = (localPlayerState.name || 'ผู้เล่น').trim().slice(0, 40) || 'ผู้เล่น'
      const res = await fetch(`${SUPABASE_URL}/rest/v1/chat_board_messages`, {
        method: 'POST',
        headers: buildSupabaseHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        }),
        body: JSON.stringify({
          author_name: author,
          message: trimmed,
          is_owner: Boolean(localPlayerState.isOwner),
        }),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        if (isMissingTableError(res.status, text)) {
          setNeedsSetup(true)
          setErrorMsg(
            'ยังไม่ได้สร้างตาราง chat_board_messages ใน Supabase — กรุณารัน supabase/chat_board_messages.sql',
          )
          return
        }
        throw new Error(`โพสต์ไม่สำเร็จ (${res.status})`)
      }
      const inserted = (await res.json().catch(() => [])) as ChatBoardMessage[]
      if (Array.isArray(inserted) && inserted[0]) {
        upsertMessage(inserted[0])
      } else {
        void fetchMessages()
      }
      setDraft('')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ส่งข้อความไม่สำเร็จ')
    } finally {
      setPosting(false)
    }
  }

  if (!open || isPhotoMode) return null

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        setChatBoardOpen(false)
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 980,
        background: 'rgba(15, 23, 42, 0.42)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(440px, calc(100vw - 24px))',
          maxHeight: '82dvh',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 18,
          background: 'rgba(15, 23, 42, 0.88)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          border: '1px solid rgba(147, 197, 253, 0.28)',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.36)',
          color: '#f1f5f9',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '12px 14px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <MessageSquareText size={17} color="#93c5fd" />
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 700, color: '#f8fafc' }}>
                บอร์ดแชทถาวร
              </div>
              <div style={{ fontSize: 11, color: 'rgba(203, 213, 225, 0.72)' }}>
                แสดง {MAX_MESSAGES} ข้อความล่าสุด • {messages.length}/{MAX_MESSAGES}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              disabled={loading}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                void fetchMessages()
              }}
              aria-label="รีเฟรชบอร์ดแชท"
              title="รีเฟรช"
              style={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                background: 'rgba(255, 255, 255, 0.08)',
                color: '#e2e8f0',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: loading ? 'wait' : 'pointer',
              }}
            >
              <RefreshCw size={13} />
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                setChatBoardOpen(false)
              }}
              aria-label="ปิดบอร์ดแชท"
              style={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                border: 'none',
                background: 'rgba(255, 255, 255, 0.1)',
                color: '#e2e8f0',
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

        {/* Fallback / Notice */}
        {errorMsg && (
          <div
            style={{
              margin: '10px 14px 0',
              padding: '8px 11px',
              borderRadius: 10,
              background: needsSetup ? 'rgba(245, 158, 11, 0.16)' : 'rgba(239, 68, 68, 0.18)',
              border: needsSetup
                ? '1px solid rgba(251, 191, 36, 0.38)'
                : '1px solid rgba(248, 113, 113, 0.4)',
              color: needsSetup ? '#fde68a' : '#fecaca',
              fontSize: 12,
              lineHeight: 1.45,
            }}
          >
            {errorMsg}
          </div>
        )}

        {/* Messages list */}
        <div
          style={{
            flex: 1,
            minHeight: 180,
            overflowY: 'auto',
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            touchAction: 'pan-y',
          }}
        >
          {loading && messages.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 0', color: 'rgba(203, 213, 225, 0.7)', fontSize: 13 }}>
              กำลังโหลดข้อความ...
            </div>
          ) : messages.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 12px', color: 'rgba(203, 213, 225, 0.68)', fontSize: 12.5, lineHeight: 1.5 }}>
              {needsSetup
                ? 'เมื่อตั้งค่าตารางใน Supabase เสร็จ ข้อความที่โพสต์จะค้างอยู่ตรงนี้ 100 ข้อความล่าสุด'
                : 'ยังไม่มีข้อความบนบอร์ด ลองเขียนทักทายคนแรกดูนะ!'}
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                style={{
                  padding: '8px 11px',
                  borderRadius: 12,
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: m.is_owner
                    ? '1px solid rgba(251, 191, 36, 0.35)'
                    : '1px solid rgba(255, 255, 255, 0.08)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 3,
                  }}
                >
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: m.is_owner ? '#fde68a' : '#93c5fd',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      minWidth: 0,
                    }}
                  >
                    {m.is_owner && (
                      <svg width="12" height="12" viewBox="0 0 24 24" aria-label="เจ้าของเกม" style={{ flexShrink: 0 }}>
                        <path
                          d="M12 2.4l2.9 6.1 6.7.9-4.9 4.7 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6-4.9-4.7 6.7-.9L12 2.4z"
                          fill="#fbbf24"
                          stroke="#92400e"
                          strokeWidth="1.6"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {m.author_name}
                    </span>
                  </span>
                  <span style={{ fontSize: 10.5, color: 'rgba(148, 163, 184, 0.85)', whiteSpace: 'nowrap' }}>
                    {formatTimeShort(m.created_at)}
                  </span>
                </div>
                <div
                  style={{
                    fontSize: 13,
                    lineHeight: 1.48,
                    color: '#f1f5f9',
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                  }}
                >
                  {m.message}
                </div>
              </div>
            ))
          )}
          <div ref={listEndRef} />
        </div>

        {/* Composer */}
        <form
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onSubmit={(e) => {
            e.preventDefault()
            e.stopPropagation()
            void handleSubmit()
          }}
          style={{
            padding: '10px 12px',
            borderTop: '1px solid rgba(255, 255, 255, 0.12)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <input
            type="text"
            value={draft}
            maxLength={MAX_MESSAGE_LEN}
            disabled={posting}
            placeholder={needsSetup ? 'รอตั้งค่า Supabase...' : 'เขียนฝากข้อความไว้บนบอร์ด...'}
            aria-label="ข้อความบอร์ดแชทถาวร"
            className="text-base"
            onKeyDown={(e) => e.stopPropagation()}
            onKeyUp={(e) => e.stopPropagation()}
            onChange={(e) => setDraft(e.target.value.slice(0, MAX_MESSAGE_LEN))}
            style={{
              flex: 1,
              minWidth: 0,
              padding: '8px 12px',
              borderRadius: 999,
              border: '1px solid rgba(255, 255, 255, 0.18)',
              background: 'rgba(255, 255, 255, 0.08)',
              color: '#f8fafc',
              fontSize: 16,
              outline: 'none',
            }}
          />
          <button
            type="submit"
            disabled={posting || !draft.trim()}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            aria-label="โพสต์ข้อความ"
            style={{
              height: 38,
              padding: '0 14px',
              borderRadius: 999,
              border: 'none',
              background: draft.trim() && !posting ? '#2563eb' : 'rgba(255, 255, 255, 0.14)',
              color: '#ffffff',
              fontSize: 12.5,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: draft.trim() && !posting ? 'pointer' : 'not-allowed',
              flexShrink: 0,
            }}
          >
            <Send size={14} />
            <span>โพสต์</span>
          </button>
        </form>
      </div>
    </div>
  )
}
