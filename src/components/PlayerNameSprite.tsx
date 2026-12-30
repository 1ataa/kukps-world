import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

interface PlayerNameSpriteProps {
  name: string
  isOwner?: boolean
  position?: [number, number, number]
}

const CANVAS_H = 128
const FONT_SIZE = 42
const PAD_X = 44
const MIN_W = 180
const MAX_W = 640
const BASE_SPRITE_H = 0.34
const STAR_OUTER_R = 16
const STAR_INNER_R = 7
const STAR_GAP = 12
const STAR_SLOT_W = STAR_OUTER_R * 2 + STAR_GAP
const FONT_SPEC = `600 ${FONT_SIZE}px -apple-system, 'Sukhumvit Set', 'Noto Sans Thai', 'Thonburi', system-ui, sans-serif`

function measureThaiWidth(ctx: CanvasRenderingContext2D, text: string): number {
  const m = ctx.measureText(text)
  const bboxW = (m.actualBoundingBoxLeft ?? 0) + (m.actualBoundingBoxRight ?? 0)
  return Math.ceil(Math.max(m.width, bboxW) * 1.12)
}

export function drawVectorStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 === 0 ? outerR : innerR
    const px = cx + Math.cos(angle) * r
    const py = cy + Math.sin(angle) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fillStyle = '#fbbf24'
  ctx.fill()
  ctx.lineWidth = Math.max(1.5, outerR * 0.14)
  ctx.strokeStyle = '#92400e'
  ctx.stroke()
}

function drawRoundedRectPath(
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

function renderNameCanvas(
  canvas: HTMLCanvasElement,
  rawName: string,
  isOwner: boolean,
  fixedWidth?: number,
): { width: number; height: number } {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { width: MIN_W, height: CANVAS_H }

  // Step 1: Measure with exact font before sizing canvas (1:1 pixels, no DPR scaling)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.direction = 'ltr'
  ctx.font = FONT_SPEC

  const starW = isOwner ? STAR_SLOT_W : 0
  const maxAllowedW = fixedWidth ?? MAX_W
  const maxTextW = Math.max(80, maxAllowedW - PAD_X * 2 - starW)
  let displayName = (rawName || 'ผู้เล่น').trim() || 'ผู้เล่น'
  if (measureThaiWidth(ctx, displayName) > maxTextW) {
    while (displayName.length > 1 && measureThaiWidth(ctx, `${displayName}...`) > maxTextW) {
      displayName = displayName.slice(0, -1)
    }
    displayName = `${displayName}...`
  }

  const safeW = measureThaiWidth(ctx, displayName)
  const W = fixedWidth ?? Math.min(MAX_W, Math.max(MIN_W, safeW + starW + PAD_X * 2))
  const H = CANVAS_H

  // Step 2: Set canvas dimensions BEFORE drawing (resets context state)
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H

  // Step 3: Reset transform, clear, and enforce LTR
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, W, H)
  ctx.direction = 'ltr'

  // Capsule background + subtle border on the exact same canvas
  const pillH = H - 28
  drawRoundedRectPath(ctx, 4, 14, W - 8, pillH, pillH / 2)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = isOwner ? 'rgba(251, 191, 36, 0.55)' : 'rgba(255, 255, 255, 0.22)'
  ctx.stroke()

  // Step 4: Re-set font/align/baseline immediately before 3-arg fillText
  ctx.font = FONT_SPEC
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  const m = ctx.measureText(displayName)
  const bboxW = (m.actualBoundingBoxLeft ?? 0) + (m.actualBoundingBoxRight ?? 0)
  const visualW = Math.max(m.width, bboxW)
  const ascent = m.actualBoundingBoxAscent ?? 0
  const descent = m.actualBoundingBoxDescent ?? 0

  const totalContentW = starW + visualW
  const startX = Math.max(PAD_X * 0.5, Math.round((W - totalContentW) / 2))

  if (isOwner) {
    drawVectorStar(ctx, startX + STAR_OUTER_R, H / 2, STAR_OUTER_R, STAR_INNER_R)
  }

  ctx.font = FONT_SPEC
  ctx.fillStyle = isOwner ? '#fef3c7' : '#ffffff'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  const drawX = Math.round(startX + starW)
  const drawY =
    ascent > 0 ? Math.round(H / 2 + (ascent - descent) / 2) : Math.round(H / 2 + FONT_SIZE * 0.34)

  ctx.fillText(displayName, drawX, drawY)

  return { width: W, height: H }
}

const NOOP_RAYCAST = () => null

export default function PlayerNameSprite({
  name,
  isOwner = false,
  position = [0, 2.52, 0],
}: PlayerNameSpriteProps) {
  const { canvas, texture, material, scaleW, canvasW } = useMemo(() => {
    const c = document.createElement('canvas')
    const { width, height } = renderNameCanvas(c, name, isOwner)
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
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
    return {
      canvas: c,
      texture: tex,
      material: mat,
      scaleW: BASE_SPRITE_H * (width / height),
      canvasW: width,
    }
  }, [name, isOwner])

  useEffect(() => {
    let cancelled = false
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (cancelled) return
        renderNameCanvas(canvas, name, isOwner, canvasW)
        texture.needsUpdate = true
      })
    }
    return () => {
      cancelled = true
      texture.dispose()
      material.dispose()
    }
  }, [canvas, canvasW, isOwner, material, name, texture])

  return (
    <sprite
      position={position}
      scale={[scaleW, BASE_SPRITE_H, 1]}
      raycast={NOOP_RAYCAST}
      material={material}
    />
  )
}
