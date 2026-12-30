import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import {
  getLiveOnlineSeconds,
  getLocalIdentity,
  localPlayerState,
  remotePlayersMap,
} from '../hooks/usePlayerSync'
import { economyState } from '../hooks/useGameEconomy'

// Placed in the open grass clearing directly ahead of the right dirt path (x≈14, facing +Z),
// clear of pine trees ([12.8,0,38.4], [14.4,0,41.8]), elephants, and pink trumpet trees (z≤25).
export const LEADERBOARD_ONLINE_POS: [number, number, number] = [14.6, 0, 36.4]
export const LEADERBOARD_RICH_POS: [number, number, number] = [17.3, 0, 35.4]
export const FLOATING_PWA_SIGN_POS: [number, number, number] = [19.9, 0, 34.2]

const THAI_FONT = "'Thonburi', 'Noto Sans Thai', 'Sukhumvit Set', system-ui, sans-serif"

interface RankEntry {
  id: string
  name: string
  value: number
  isSelf: boolean
}

function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(s / 3600)
  const mins = Math.floor((s % 3600) / 60)
  if (hours > 0) return `${hours} ชม. ${mins} น.`
  if (mins > 0) return `${mins} นาที`
  return `${s} วิ`
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.arcTo(x + w, y, x + w, y + r, r)
  ctx.lineTo(x + w, y + h - r)
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
  ctx.lineTo(x + r, y + h)
  ctx.arcTo(x, y + h, x, y + h - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x, y, x + r, y, r)
  ctx.closePath()
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text
  let out = text
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxW) {
    out = out.slice(0, -1)
  }
  return `${out}…`
}

function formatMoneyShort(amount: number): string {
  const n = Math.max(0, Math.floor(amount))
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M ฿`
  if (n >= 100_000) return `${(n / 1_000).toFixed(1)}k ฿`
  return `${n.toLocaleString()} ฿`
}

function drawLeaderboardCanvas(
  canvas: HTMLCanvasElement,
  title: string,
  subtitle: string,
  accent: string,
  entries: RankEntry[],
  formatValue: (v: number) => string,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = canvas.width
  const h = canvas.height
  const padX = Math.round(w * 0.065) // ~33px left & right outer margin
  const rowW = w - padX * 2
  const innerPad = 16
  const valRightX = w - padX - innerPad
  const maxValW = Math.round(rowW * 0.34)
  const badgeCenterX = padX + 28
  const nameLeftX = padX + 56

  // Deep slate card background for high readability across day/sunset/night
  ctx.fillStyle = '#0f172a'
  ctx.fillRect(0, 0, w, h)

  // Subtle top accent banner
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, w, 92)

  // Header title
  ctx.font = `700 31px ${THAI_FONT}`
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(title, w / 2, 46, w - padX * 2)

  // Subtitle
  ctx.font = `600 17px ${THAI_FONT}`
  ctx.fillStyle = '#94a3b8'
  ctx.fillText(subtitle, w / 2, 122, w - padX * 2)

  const medals = ['#facc15', '#e2e8f0', '#fb923c']
  const startY = 152
  const rowH = 74

  if (entries.length === 0) {
    ctx.font = `600 24px ${THAI_FONT}`
    ctx.fillStyle = '#cbd5e1'
    ctx.fillText('ยังไม่มีข้อมูลผู้เล่น', w / 2, h / 2)
    return
  }

  entries.slice(0, 6).forEach((entry, idx) => {
    const ry = startY + idx * rowH
    drawRoundedRect(ctx, padX, ry, rowW, 60, 14)
    ctx.fillStyle = entry.isSelf ? 'rgba(16, 185, 129, 0.24)' : 'rgba(30, 41, 59, 0.88)'
    ctx.fill()
    ctx.lineWidth = entry.isSelf ? 2 : 1
    ctx.strokeStyle = entry.isSelf ? 'rgba(52, 211, 153, 0.65)' : 'rgba(255, 255, 255, 0.1)'
    ctx.stroke()

    // Rank badge
    const badgeColor = medals[idx] ?? '#64748b'
    ctx.beginPath()
    ctx.arc(badgeCenterX, ry + 30, 16, 0, Math.PI * 2)
    ctx.fillStyle = badgeColor
    ctx.fill()

    ctx.font = `800 19px ${THAI_FONT}`
    ctx.fillStyle = idx < 3 ? '#0f172a' : '#f8fafc'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(idx + 1), badgeCenterX, ry + 31)

    // Value (right-aligned with guaranteed margin & maxWidth clamp)
    const valStr = formatValue(entry.value)
    ctx.font = `700 21px ${THAI_FONT}`
    ctx.fillStyle = idx === 0 ? '#fde047' : '#a7f3d0'
    ctx.textAlign = 'right'
    const measuredValW = Math.min(ctx.measureText(valStr).width, maxValW)
    ctx.fillText(valStr, valRightX, ry + 31, maxValW)

    // Player name (left-aligned, truncated with >=20px gap before value column)
    ctx.font = `600 21px ${THAI_FONT}`
    ctx.fillStyle = '#f8fafc'
    ctx.textAlign = 'left'
    const labelName = entry.isSelf ? `${entry.name} (คุณ)` : entry.name
    const maxNameW = Math.max(72, valRightX - measuredValW - 20 - nameLeftX)
    const fittedName = truncateText(ctx, labelName, maxNameW)
    ctx.fillText(fittedName, nameLeftX, ry + 31, maxNameW)
  })
}

function drawPwaSignCanvas(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = canvas.width
  const h = canvas.height

  ctx.fillStyle = '#0f172a'
  ctx.fillRect(0, 0, w, h)

  // Emerald top header
  ctx.fillStyle = '#059669'
  ctx.fillRect(0, 0, w, 86)

  ctx.font = `700 30px ${THAI_FONT}`
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('เพิ่มเว็บลงหน้าจอโฮม', w / 2, 43)

  // Subtitle
  ctx.font = `600 20px ${THAI_FONT}`
  ctx.fillStyle = '#a7f3d0'
  ctx.fillText('เล่นเต็มจอลื่นๆ เหมือนแอป ไม่เกะกะแถบเบราว์เซอร์', w / 2, 118)

  // iOS Card
  drawRoundedRect(ctx, 28, 150, w - 56, 134, 18)
  ctx.fillStyle = 'rgba(30, 58, 138, 0.36)'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(96, 165, 250, 0.5)'
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.font = `700 25px ${THAI_FONT}`
  ctx.fillStyle = '#93c5fd'
  ctx.fillText('iOS / iPadOS (Safari)', 50, 186)

  ctx.font = `600 21px ${THAI_FONT}`
  ctx.fillStyle = '#f1f5f9'
  ctx.fillText('1. แตะปุ่มแชร์ (ไอคอนลูกศรขึ้น) ด้านล่าง/บน', 50, 224)
  ctx.fillText('2. เลือก "เพิ่มไปยังหน้าจอโฮม"', 50, 258)

  // Android Card
  drawRoundedRect(ctx, 28, 306, w - 56, 134, 18)
  ctx.fillStyle = 'rgba(6, 78, 59, 0.42)'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)'
  ctx.stroke()

  ctx.font = `700 25px ${THAI_FONT}`
  ctx.fillStyle = '#6ee7b7'
  ctx.fillText('Android (Chrome)', 50, 342)

  ctx.font = `600 21px ${THAI_FONT}`
  ctx.fillStyle = '#f1f5f9'
  ctx.fillText('1. แตะเมนู ⋮ (จุด 3 จุดมุมขวาบน)', 50, 380)
  ctx.fillText('2. เลือก "เพิ่มลงในหน้าจอหลัก"', 50, 414)
}

function LeaderboardBoard({
  position,
  rotationY = Math.PI,
  title,
  accent,
  mode,
}: {
  position: [number, number, number]
  rotationY?: number
  title: string
  accent: string
  mode: 'online' | 'rich'
}) {
  const { canvas, texture, material } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 640
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.generateMipmaps = false
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
    return { canvas: c, texture: tex, material: mat }
  }, [])

  const lastSigRef = useRef<string>('')

  useEffect(() => {
    let cancelled = false

    const computeAndDraw = (force = false) => {
      if (cancelled) return
      const myId = getLocalIdentity() || 'local'
      const list: RankEntry[] = [
        {
          id: myId,
          name: localPlayerState.name || 'ผู้เล่น',
          value:
            mode === 'online'
              ? getLiveOnlineSeconds()
              : Math.floor(economyState.money),
          isSelf: true,
        },
      ]

      remotePlayersMap.forEach((p, id) => {
        if (id === myId) return
        list.push({
          id,
          name: p.name || id,
          value:
            mode === 'online'
              ? Math.floor(p.onlineSeconds ?? 0)
              : Math.floor(p.money ?? 0),
          isSelf: false,
        })
      })

      list.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
      const top = list.slice(0, 6)
      // For online mode, compare by minute bucket so canvas redraws only when display changes
      const sig = top
        .map((e) =>
          mode === 'online'
            ? `${e.id}:${e.name}:${formatDuration(e.value)}`
            : `${e.id}:${e.name}:${e.value}`,
        )
        .join('|')

      if (!force && sig === lastSigRef.current) return
      lastSigRef.current = sig
      drawLeaderboardCanvas(
        canvas,
        title,
        mode === 'online' ? 'เวลาสะสม (ผู้เล่นในห้องนี้)' : 'ยอดเงินตอนนี้ (ผู้เล่นในห้องนี้)',
        accent,
        top,
        mode === 'online' ? formatDuration : formatMoneyShort,
      )
      texture.needsUpdate = true
    }

    computeAndDraw(true)
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => computeAndDraw(true))
    }

    const id = window.setInterval(() => computeAndDraw(false), 6000)
    return () => {
      cancelled = true
      window.clearInterval(id)
      texture.dispose()
      material.dispose()
    }
  }, [accent, canvas, material, mode, texture, title])

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Wooden posts */}
      <mesh position={[-1.08, 1.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 2.9, 0.14]} />
        <meshStandardMaterial color="#7c5030" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[1.08, 1.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 2.9, 0.14]} />
        <meshStandardMaterial color="#7c5030" roughness={0.9} flatShading />
      </mesh>

      {/* Wooden outer frame */}
      <mesh position={[0, 1.92, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.32, 2.74, 0.14]} />
        <meshStandardMaterial color="#8d5b34" roughness={0.88} flatShading />
      </mesh>

      {/* Little snow-dusted roof cap */}
      <mesh position={[0, 3.36, 0]} castShadow>
        <boxGeometry args={[2.56, 0.16, 0.42]} />
        <meshStandardMaterial color="#6e492c" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 3.46, 0]}>
        <boxGeometry args={[2.5, 0.06, 0.4]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.92} />
      </mesh>

      {/* CanvasTexture leaderboard display face */}
      <mesh position={[0, 1.92, 0.078]} material={material}>
        <planeGeometry args={[2.08, 2.52]} />
      </mesh>
    </group>
  )
}

function FloatingPwaGuideSign() {
  const floatRef = useRef<THREE.Group>(null)
  const baseY = 1.95

  const { canvas, texture, material } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 480
    drawPwaSignCanvas(c)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.generateMipmaps = false
    tex.needsUpdate = true
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
    return { canvas: c, texture: tex, material: mat }
  }, [])

  useEffect(() => {
    let cancelled = false
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (cancelled) return
        drawPwaSignCanvas(canvas)
        texture.needsUpdate = true
      })
    }
    return () => {
      cancelled = true
      texture.dispose()
      material.dispose()
    }
  }, [canvas, material, texture])

  useFrame((state) => {
    const g = floatRef.current
    if (!g) return
    const t = state.clock.elapsedTime
    g.position.y = baseY + Math.sin(t * 1.8) * 0.12
  })

  return (
    <group
      position={FLOATING_PWA_SIGN_POS}
      rotation={[0, Math.PI + 0.52, 0]}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Subtle ground ring indicator under floating sign */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.55, 0.72, 16]} />
        <meshBasicMaterial color="#34d399" transparent opacity={0.35} />
      </mesh>

      {/* Bobbing sign body */}
      <group ref={floatRef} position={[0, baseY, 0]}>
        <mesh castShadow>
          <boxGeometry args={[2.56, 1.96, 0.12]} />
          <meshStandardMaterial color="#1e293b" roughness={0.78} flatShading />
        </mesh>
        {/* Soft emerald top trim */}
        <mesh position={[0, 1.01, 0]}>
          <boxGeometry args={[2.62, 0.07, 0.15]} />
          <meshStandardMaterial color="#10b981" roughness={0.65} flatShading />
        </mesh>
        {/* Front CanvasTexture display */}
        <mesh position={[0, 0, 0.068]} material={material}>
          <planeGeometry args={[2.38, 1.78]} />
        </mesh>
        {/* Back face */}
        <mesh position={[0, 0, -0.068]} rotation={[0, Math.PI, 0]} material={material}>
          <planeGeometry args={[2.38, 1.78]} />
        </mesh>
      </group>
    </group>
  )
}

export default function ChristmasLeaderboards() {
  return (
    <group>
      <LeaderboardBoard
        position={LEADERBOARD_ONLINE_POS}
        rotationY={Math.PI + 0.32}
        title="ออนไลน์นานที่สุด"
        accent="#0284c7"
        mode="online"
      />
      <LeaderboardBoard
        position={LEADERBOARD_RICH_POS}
        rotationY={Math.PI + 0.42}
        title="รวยที่สุด"
        accent="#d97706"
        mode="rich"
      />
      <FloatingPwaGuideSign />
    </group>
  )
}
