import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

interface PlayerNameSpriteProps {
  name: string
  position?: [number, number, number]
}

const CANVAS_H = 128
const FONT_SIZE = 42
const PAD_X = 44
const MIN_W = 180
const MAX_W = 640
const BASE_SPRITE_H = 0.34
// Safety multiplier for iOS Safari CoreText Thai rendering wider than measureText()
const THAI_WIDTH_SAFETY = 1.12
const FONT_SPEC = `600 ${FONT_SIZE}px -apple-system, 'Sukhumvit Set', 'Noto Sans Thai', 'Thonburi', system-ui, sans-serif`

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

function renderNameCanvas(canvas: HTMLCanvasElement, rawName: string): { width: number; height: number } {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { width: MIN_W, height: CANVAS_H }

  // Step 1: Measure with exact font before sizing canvas (1:1 pixels, no DPR scaling)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.font = FONT_SPEC

  const maxTextW = MAX_W - PAD_X * 2
  let displayName = (rawName || 'ผู้เล่น').trim() || 'ผู้เล่น'
  if (ctx.measureText(displayName).width * THAI_WIDTH_SAFETY > maxTextW) {
    while (
      displayName.length > 1 &&
      ctx.measureText(`${displayName}...`).width * THAI_WIDTH_SAFETY > maxTextW
    ) {
      displayName = displayName.slice(0, -1)
    }
    displayName = `${displayName}...`
  }

  const measuredW = ctx.measureText(displayName).width
  const W = Math.min(MAX_W, Math.max(MIN_W, Math.ceil(measuredW * THAI_WIDTH_SAFETY) + PAD_X * 2))
  const H = CANVAS_H

  // Step 2: Set canvas dimensions BEFORE drawing (resets context state)
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H

  // Step 3: Reset transform, clear, and re-apply font/alignment after resize
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, W, H)

  // Capsule background + subtle border on the exact same canvas
  const pillH = H - 28
  drawRoundedRectPath(ctx, 4, 14, W - 8, pillH, pillH / 2)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'
  ctx.stroke()

  // Centered white text with strict maxWidth inside horizontal padding
  ctx.font = FONT_SPEC
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(displayName, W / 2, H / 2 + 2, W - PAD_X * 2)

  return { width: W, height: H }
}

const NOOP_RAYCAST = () => null

export default function PlayerNameSprite({
  name,
  position = [0, 2.52, 0],
}: PlayerNameSpriteProps) {
  const { canvas, texture, material, scaleW } = useMemo(() => {
    const c = document.createElement('canvas')
    const { width, height } = renderNameCanvas(c, name)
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
    }
  }, [name])

  useEffect(() => {
    let cancelled = false
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (cancelled) return
        renderNameCanvas(canvas, name)
        texture.needsUpdate = true
      })
    }
    return () => {
      cancelled = true
      texture.dispose()
      material.dispose()
    }
  }, [canvas, material, name, texture])

  return (
    <sprite
      position={position}
      scale={[scaleW, BASE_SPRITE_H, 1]}
      raycast={NOOP_RAYCAST}
      material={material}
    />
  )
}
