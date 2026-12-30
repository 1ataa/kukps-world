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
// angled in a gentle diagonal arc toward the trail, clear of pine trees, elephants, and pink trees.
export const LEADERBOARD_ONLINE_POS: [number, number, number] = [14.6, 0, 36.4]
export const LEADERBOARD_RICH_POS: [number, number, number] = [17.3, 0, 35.4]
export const FLOATING_PWA_SIGN_POS: [number, number, number] = [19.9, 0, 34.2]

const THAI_FONT = "-apple-system, 'Sukhumvit Set', 'Noto Sans Thai', 'Thonburi', system-ui, sans-serif"
// Safety multiplier for iOS Safari CoreText Thai rendering wider than measureText()
const THAI_WIDTH_SAFETY = 1.12

// Fixed 1:1 pixel canvas dimensions matching planeGeometry aspect ratios (no DPR scaling)
const LB_W = 1024
const LB_H = 1024
const PWA_W = 1024
const PWA_H = 768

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
  if (mins > 0) return `${mins} น.`
  return `${s} วิ`
}

function formatMoneyShort(amount: number): string {
  const n = Math.max(0, Math.floor(amount))
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M ฿`
  if (n >= 100_000) return `${(n / 1_000).toFixed(1)}k ฿`
  return `${n.toLocaleString()} ฿`
}

function measureSafeWidth(ctx: CanvasRenderingContext2D, text: string): number {
  return ctx.measureText(text).width * THAI_WIDTH_SAFETY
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
  if (measureSafeWidth(ctx, text) <= maxW) return text
  let out = text
  while (out.length > 1 && measureSafeWidth(ctx, `${out}...`) > maxW) {
    out = out.slice(0, -1)
  }
  return `${out}...`
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  startPx: number,
  minPx: number,
  maxW: number,
): number {
  let size = startPx
  ctx.font = `${weight} ${size}px ${THAI_FONT}`
  while (size > minPx && measureSafeWidth(ctx, text) > maxW) {
    size -= 2
    ctx.font = `${weight} ${size}px ${THAI_FONT}`
  }
  return size
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2,
): number {
  const words = text.split(' ')
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (measureSafeWidth(ctx, candidate) <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      if (measureSafeWidth(ctx, word) > maxWidth) {
        let chunk = ''
        for (const ch of word) {
          if (measureSafeWidth(ctx, chunk + ch) > maxWidth && chunk) {
            lines.push(chunk)
            chunk = ch
          } else {
            chunk += ch
          }
        }
        current = chunk
      } else {
        current = word
      }
    }
  }
  if (current) lines.push(current)

  const count = Math.min(lines.length, maxLines)
  for (let i = 0; i < count; i++) {
    const line =
      i === maxLines - 1 && lines.length > maxLines
        ? truncateText(ctx, lines[i], maxWidth)
        : lines[i]
    ctx.fillText(line, x, startY + i * lineHeight, maxWidth)
  }
  return count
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

  const W = LB_W
  const H = LB_H
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H

  // Reset transform & clear every redraw (no DPR scaling)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, W, H)

  const PAD_X = Math.round(W * 0.08) // 82px left & right outer margin (8%)
  const cardW = W - PAD_X * 2
  const cardRight = W - PAD_X
  const cardPadX = 28
  const valRightX = cardRight - cardPadX
  const maxValW = Math.round(W * 0.30) // 307px dedicated right value column
  const badgeCenterX = PAD_X + 46
  const nameLeftX = PAD_X + 94

  // Deep slate background
  ctx.fillStyle = '#0f172a'
  ctx.fillRect(0, 0, W, H)

  // Top accent banner
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, W, 146)

  // Header title (strictly centered, auto-fit inside W - PAD_X * 2)
  fitFontSize(ctx, title, 700, 52, 34, cardW)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(title, W / 2, 73, cardW)

  // Subtitle (strictly centered, auto-fit inside W - PAD_X * 2)
  fitFontSize(ctx, subtitle, 600, 28, 20, cardW)
  ctx.fillStyle = '#94a3b8'
  ctx.textAlign = 'center'
  ctx.fillText(subtitle, W / 2, 196, cardW)

  const medals = ['#facc15', '#e2e8f0', '#fb923c']
  const startY = 246
  const rowH = 118
  const cardH = 98

  if (entries.length === 0) {
    ctx.font = `600 38px ${THAI_FONT}`
    ctx.fillStyle = '#cbd5e1'
    ctx.textAlign = 'center'
    ctx.fillText('ยังไม่มีข้อมูลผู้เล่น', W / 2, H / 2, cardW)
    return
  }

  entries.slice(0, 6).forEach((entry, idx) => {
    const ry = startY + idx * rowH
    const cy = ry + cardH / 2
    drawRoundedRect(ctx, PAD_X, ry, cardW, cardH, 22)
    ctx.fillStyle = entry.isSelf ? 'rgba(16, 185, 129, 0.24)' : 'rgba(30, 41, 59, 0.9)'
    ctx.fill()
    ctx.lineWidth = entry.isSelf ? 4 : 2
    ctx.strokeStyle = entry.isSelf ? 'rgba(52, 211, 153, 0.7)' : 'rgba(255, 255, 255, 0.12)'
    ctx.stroke()

    // Rank badge
    const badgeColor = medals[idx] ?? '#64748b'
    ctx.beginPath()
    ctx.arc(badgeCenterX, cy, 26, 0, Math.PI * 2)
    ctx.fillStyle = badgeColor
    ctx.fill()

    ctx.font = `800 30px ${THAI_FONT}`
    ctx.fillStyle = idx < 3 ? '#0f172a' : '#f8fafc'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(idx + 1), badgeCenterX, cy + 1)

    // Right value column: strictly textAlign = 'right', auto-shrink font if wider than maxValW
    const valStr = formatValue(entry.value)
    fitFontSize(ctx, valStr, 700, 34, 22, maxValW)
    const safeValW = Math.min(measureSafeWidth(ctx, valStr), maxValW)
    ctx.fillStyle = idx === 0 ? '#fde047' : '#a7f3d0'
    ctx.textAlign = 'right'
    ctx.fillText(valStr, valRightX, cy + 1, maxValW)

    // Left name column: strictly textAlign = 'left', >= 28px gap before value column
    ctx.font = `600 34px ${THAI_FONT}`
    ctx.fillStyle = '#f8fafc'
    ctx.textAlign = 'left'
    const labelName = entry.isSelf ? `${entry.name} (คุณ)` : entry.name
    const maxNameW = Math.max(120, valRightX - safeValW - 28 - nameLeftX)
    const fittedName = truncateText(ctx, labelName, maxNameW)
    ctx.fillText(fittedName, nameLeftX, cy + 1, maxNameW)
  })
}

function drawPwaSignCanvas(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const W = PWA_W
  const H = PWA_H
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H

  // Reset transform & clear every redraw (no DPR scaling)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, W, H)

  const PAD_X = Math.round(W * 0.08) // 82px left & right outer margin (8%)
  const cardW = W - PAD_X * 2
  const innerPadX = 32
  const innerTextW = cardW - innerPadX * 2

  ctx.fillStyle = '#0f172a'
  ctx.fillRect(0, 0, W, H)

  // Emerald top header
  ctx.fillStyle = '#059669'
  ctx.fillRect(0, 0, W, 130)

  // Header title (centered + auto-fit)
  const titleText = 'เพิ่มเว็บลงหน้าจอโฮม'
  fitFontSize(ctx, titleText, 700, 46, 32, cardW)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(titleText, W / 2, 65, cardW)

  // Subtitle (centered + auto-fit inside W - PAD_X * 2)
  const subtitleText = 'เล่นเต็มจอลื่นๆ เหมือนแอป ไม่เกะกะแถบเบราว์เซอร์'
  fitFontSize(ctx, subtitleText, 600, 28, 20, cardW)
  ctx.fillStyle = '#a7f3d0'
  ctx.textAlign = 'center'
  ctx.fillText(subtitleText, W / 2, 178, cardW)

  // iOS Card
  const card1Y = 224
  const cardH = 232
  drawRoundedRect(ctx, PAD_X, card1Y, cardW, cardH, 26)
  ctx.fillStyle = 'rgba(30, 58, 138, 0.38)'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(96, 165, 250, 0.5)'
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  fitFontSize(ctx, 'iOS / iPadOS (Safari)', 700, 36, 26, innerTextW)
  ctx.fillStyle = '#93c5fd'
  ctx.fillText('iOS / iPadOS (Safari)', PAD_X + innerPadX, card1Y + 48, innerTextW)

  ctx.font = `600 28px ${THAI_FONT}`
  ctx.fillStyle = '#f1f5f9'
  const iosLine1Count = wrapText(
    ctx,
    '1. แตะปุ่มแชร์ (ลูกศรขึ้น) ใน Safari',
    PAD_X + innerPadX,
    card1Y + 104,
    innerTextW,
    38,
    2,
  )
  wrapText(
    ctx,
    '2. เลือก "เพิ่มไปยังหน้าจอโฮม"',
    PAD_X + innerPadX,
    card1Y + 104 + iosLine1Count * 46,
    innerTextW,
    38,
    2,
  )

  // Android Card
  const card2Y = 484
  drawRoundedRect(ctx, PAD_X, card2Y, cardW, cardH, 26)
  ctx.fillStyle = 'rgba(6, 78, 59, 0.44)'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)'
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  fitFontSize(ctx, 'Android (Chrome)', 700, 36, 26, innerTextW)
  ctx.fillStyle = '#6ee7b7'
  ctx.fillText('Android (Chrome)', PAD_X + innerPadX, card2Y + 48, innerTextW)

  ctx.font = `600 28px ${THAI_FONT}`
  ctx.fillStyle = '#f1f5f9'
  const andLine1Count = wrapText(
    ctx,
    '1. แตะเมนู ⋮ (มุมขวาบน) ใน Chrome',
    PAD_X + innerPadX,
    card2Y + 104,
    innerTextW,
    38,
    2,
  )
  wrapText(
    ctx,
    '2. เลือก "เพิ่มลงในหน้าจอหลัก"',
    PAD_X + innerPadX,
    card2Y + 104 + andLine1Count * 46,
    innerTextW,
    38,
    2,
  )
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
    c.width = LB_W
    c.height = LB_H
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = THREE.ClampToEdgeWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
    tex.repeat.set(1, 1)
    tex.offset.set(0, 0)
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
      <mesh position={[-1.12, 1.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 2.7, 0.14]} />
        <meshStandardMaterial color="#7c5030" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[1.12, 1.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 2.7, 0.14]} />
        <meshStandardMaterial color="#7c5030" roughness={0.9} flatShading />
      </mesh>

      {/* Wooden outer frame (half-depth 0.07; display plane sits 0.025 proud at +0.095) */}
      <mesh position={[0, 1.85, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.38, 2.38, 0.14]} />
        <meshStandardMaterial color="#8d5b34" roughness={0.88} flatShading />
      </mesh>

      {/* Little snow-dusted roof cap */}
      <mesh position={[0, 3.12, 0]} castShadow>
        <boxGeometry args={[2.62, 0.16, 0.42]} />
        <meshStandardMaterial color="#6e492c" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 3.22, 0]}>
        <boxGeometry args={[2.56, 0.06, 0.4]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.92} />
      </mesh>

      {/* CanvasTexture display face (exact 1:1 ratio matching 1024x1024) */}
      <mesh position={[0, 1.85, 0.095]} material={material}>
        <planeGeometry args={[2.16, 2.16]} />
      </mesh>
    </group>
  )
}

function FloatingPwaGuideSign() {
  const floatRef = useRef<THREE.Group>(null)
  const baseY = 1.92

  const { canvas, texture, material } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = PWA_W
    c.height = PWA_H
    drawPwaSignCanvas(c)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = THREE.ClampToEdgeWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
    tex.repeat.set(1, 1)
    tex.offset.set(0, 0)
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

      {/* Bobbing sign body (exact 4:3 ratio matching 1024x768; planes sit 0.025 proud) */}
      <group ref={floatRef} position={[0, baseY, 0]}>
        <mesh castShadow>
          <boxGeometry args={[2.58, 1.98, 0.12]} />
          <meshStandardMaterial color="#1e293b" roughness={0.78} flatShading />
        </mesh>
        {/* Soft emerald top trim */}
        <mesh position={[0, 1.02, 0]}>
          <boxGeometry args={[2.64, 0.07, 0.15]} />
          <meshStandardMaterial color="#10b981" roughness={0.65} flatShading />
        </mesh>
        {/* Front CanvasTexture display */}
        <mesh position={[0, 0, 0.085]} material={material}>
          <planeGeometry args={[2.4, 1.8]} />
        </mesh>
        {/* Back face */}
        <mesh position={[0, 0, -0.085]} rotation={[0, Math.PI, 0]} material={material}>
          <planeGeometry args={[2.4, 1.8]} />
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
