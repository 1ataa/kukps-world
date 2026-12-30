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

const THAI_FONT = "'Thonburi', 'Noto Sans Thai', 'Sukhumvit Set', system-ui, sans-serif"

// Exact fixed canvas dimensions matching planeGeometry aspect ratios (no DPR scaling)
const LB_CANVAS_W = 1024
const LB_CANVAS_H = 1024
const PWA_CANVAS_W = 1024
const PWA_CANVAS_H = 768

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

function drawWrappedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2,
) {
  const tokens = text.split(' ')
  const lines: string[] = []
  let current = ''

  for (const token of tokens) {
    const candidate = current ? `${current} ${token}` : token
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      // If a single token is wider than maxWidth, break by character
      if (ctx.measureText(token).width > maxWidth) {
        let chunk = ''
        for (const ch of token) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk)
            chunk = ch
          } else {
            chunk += ch
          }
        }
        current = chunk
      } else {
        current = token
      }
    }
  }
  if (current) lines.push(current)

  lines.slice(0, maxLines).forEach((line, idx) => {
    const finalLine =
      idx === maxLines - 1 && lines.length > maxLines
        ? truncateText(ctx, line, maxWidth)
        : line
    ctx.fillText(finalLine, x, startY + idx * lineHeight, maxWidth)
  })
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

  const W = LB_CANVAS_W
  const H = LB_CANVAS_H
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H

  // Reset transform & clear every redraw so no stale matrix/scale ever lingers
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, W, H)

  const PAD_X = Math.round(W * 0.07) // 72px guaranteed margin on left & right
  const contentW = W - PAD_X * 2
  const innerPad = 28
  const valRightX = W - PAD_X - innerPad
  const maxValW = Math.round(contentW * 0.34)
  const badgeCenterX = PAD_X + 48
  const nameLeftX = PAD_X + 98

  // Deep slate card background
  ctx.fillStyle = '#0f172a'
  ctx.fillRect(0, 0, W, H)

  // Top accent banner
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, W, 148)

  // Header title (strictly centered with maxWidth)
  ctx.font = `700 54px ${THAI_FONT}`
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(title, W / 2, 74, contentW)

  // Subtitle
  ctx.font = `600 30px ${THAI_FONT}`
  ctx.fillStyle = '#94a3b8'
  ctx.textAlign = 'center'
  ctx.fillText(subtitle, W / 2, 198, contentW)

  const medals = ['#facc15', '#e2e8f0', '#fb923c']
  const startY = 248
  const rowH = 118
  const cardH = 98

  if (entries.length === 0) {
    ctx.font = `600 40px ${THAI_FONT}`
    ctx.fillStyle = '#cbd5e1'
    ctx.textAlign = 'center'
    ctx.fillText('ยังไม่มีข้อมูลผู้เล่น', W / 2, H / 2, contentW)
    return
  }

  entries.slice(0, 6).forEach((entry, idx) => {
    const ry = startY + idx * rowH
    drawRoundedRect(ctx, PAD_X, ry, contentW, cardH, 22)
    ctx.fillStyle = entry.isSelf ? 'rgba(16, 185, 129, 0.24)' : 'rgba(30, 41, 59, 0.9)'
    ctx.fill()
    ctx.lineWidth = entry.isSelf ? 4 : 2
    ctx.strokeStyle = entry.isSelf ? 'rgba(52, 211, 153, 0.7)' : 'rgba(255, 255, 255, 0.12)'
    ctx.stroke()

    // Rank badge
    const badgeColor = medals[idx] ?? '#64748b'
    ctx.beginPath()
    ctx.arc(badgeCenterX, ry + cardH / 2, 28, 0, Math.PI * 2)
    ctx.fillStyle = badgeColor
    ctx.fill()

    ctx.font = `800 32px ${THAI_FONT}`
    ctx.fillStyle = idx < 3 ? '#0f172a' : '#f8fafc'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(idx + 1), badgeCenterX, ry + cardH / 2 + 1)

    // Value column (right-aligned at W - PAD_X - innerPad; shrink font if needed)
    const valStr = formatValue(entry.value)
    let valFontSize = 36
    ctx.font = `700 ${valFontSize}px ${THAI_FONT}`
    while (valFontSize > 24 && ctx.measureText(valStr).width > maxValW) {
      valFontSize -= 2
      ctx.font = `700 ${valFontSize}px ${THAI_FONT}`
    }
    const measuredValW = Math.min(ctx.measureText(valStr).width, maxValW)
    ctx.fillStyle = idx === 0 ? '#fde047' : '#a7f3d0'
    ctx.textAlign = 'right'
    ctx.fillText(valStr, valRightX, ry + cardH / 2 + 1, maxValW)

    // Name column (left-aligned, truncated with >= 28px gap before value column)
    ctx.font = `600 36px ${THAI_FONT}`
    ctx.fillStyle = '#f8fafc'
    ctx.textAlign = 'left'
    const labelName = entry.isSelf ? `${entry.name} (คุณ)` : entry.name
    const maxNameW = Math.max(120, valRightX - measuredValW - 28 - nameLeftX)
    const fittedName = truncateText(ctx, labelName, maxNameW)
    ctx.fillText(fittedName, nameLeftX, ry + cardH / 2 + 1, maxNameW)
  })
}

function drawPwaSignCanvas(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const W = PWA_CANVAS_W
  const H = PWA_CANVAS_H
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, W, H)

  const PAD_X = Math.round(W * 0.07) // 72px margin on left & right
  const contentW = W - PAD_X * 2
  const innerPad = 32
  const innerTextW = contentW - innerPad * 2

  ctx.fillStyle = '#0f172a'
  ctx.fillRect(0, 0, W, H)

  // Emerald top header
  ctx.fillStyle = '#059669'
  ctx.fillRect(0, 0, W, 134)

  ctx.font = `700 48px ${THAI_FONT}`
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('เพิ่มเว็บลงหน้าจอโฮม', W / 2, 67, contentW)

  // Subtitle (centered + clamped strictly inside contentW)
  ctx.font = `600 30px ${THAI_FONT}`
  ctx.fillStyle = '#a7f3d0'
  ctx.textAlign = 'center'
  ctx.fillText('เล่นเต็มจอลื่นๆ เหมือนแอป ไม่เกะกะแถบเบราว์เซอร์', W / 2, 184, contentW)

  // iOS Card
  const card1Y = 232
  const cardH = 224
  drawRoundedRect(ctx, PAD_X, card1Y, contentW, cardH, 28)
  ctx.fillStyle = 'rgba(30, 58, 138, 0.36)'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(96, 165, 250, 0.5)'
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.font = `700 38px ${THAI_FONT}`
  ctx.fillStyle = '#93c5fd'
  ctx.fillText('iOS / iPadOS (Safari)', PAD_X + innerPad, card1Y + 54, innerTextW)

  ctx.font = `600 31px ${THAI_FONT}`
  ctx.fillStyle = '#f1f5f9'
  drawWrappedLines(
    ctx,
    '1. แตะปุ่มแชร์ (ไอคอนลูกศรขึ้น) ด้านล่างหรือด้านบน',
    PAD_X + innerPad,
    card1Y + 114,
    innerTextW,
    40,
    1,
  )
  drawWrappedLines(
    ctx,
    '2. เลือก "เพิ่มไปยังหน้าจอโฮม"',
    PAD_X + innerPad,
    card1Y + 168,
    innerTextW,
    40,
    1,
  )

  // Android Card
  const card2Y = 488
  drawRoundedRect(ctx, PAD_X, card2Y, contentW, cardH, 28)
  ctx.fillStyle = 'rgba(6, 78, 59, 0.42)'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)'
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.font = `700 38px ${THAI_FONT}`
  ctx.fillStyle = '#6ee7b7'
  ctx.fillText('Android (Chrome)', PAD_X + innerPad, card2Y + 54, innerTextW)

  ctx.font = `600 31px ${THAI_FONT}`
  ctx.fillStyle = '#f1f5f9'
  drawWrappedLines(
    ctx,
    '1. แตะเมนู ⋮ (จุด 3 จุดมุมขวาบน)',
    PAD_X + innerPad,
    card2Y + 114,
    innerTextW,
    40,
    1,
  )
  drawWrappedLines(
    ctx,
    '2. เลือก "เพิ่มลงในหน้าจอหลัก"',
    PAD_X + innerPad,
    card2Y + 168,
    innerTextW,
    40,
    1,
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
    c.width = LB_CANVAS_W
    c.height = LB_CANVAS_H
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

      {/* Wooden outer frame (1:1 aspect matching 1024x1024 canvas) */}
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
      <mesh position={[0, 1.85, 0.082]} material={material}>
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
    c.width = PWA_CANVAS_W
    c.height = PWA_CANVAS_H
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

      {/* Bobbing sign body (exact 4:3 ratio matching 1024x768) */}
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
        <mesh position={[0, 0, 0.07]} material={material}>
          <planeGeometry args={[2.4, 1.8]} />
        </mesh>
        {/* Back face */}
        <mesh position={[0, 0, -0.07]} rotation={[0, Math.PI, 0]} material={material}>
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
