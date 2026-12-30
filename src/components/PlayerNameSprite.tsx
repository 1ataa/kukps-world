import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

interface PlayerNameSpriteProps {
  name: string
  position?: [number, number, number]
}

// Exact 4:1 power-of-two canvas for sharp rendering on iOS/Android Safari without DPR drift
const CANVAS_W = 512
const CANVAS_H = 128
const FONT_SPEC =
  "600 36px 'Thonburi', 'Noto Sans Thai', 'Sukhumvit Set', system-ui, -apple-system, sans-serif"

function drawNameTag(canvas: HTMLCanvasElement, rawName: string) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H)
  ctx.font = FONT_SPEC

  const padX = 34
  const maxTextW = CANVAS_W - padX * 2 - 28
  let label = (rawName || 'ผู้เล่น').trim() || 'ผู้เล่น'
  if (ctx.measureText(label).width > maxTextW) {
    while (label.length > 1 && ctx.measureText(`${label}…`).width > maxTextW) {
      label = label.slice(0, -1)
    }
    label = `${label}…`
  }

  const textW = Math.min(ctx.measureText(label).width, maxTextW)
  const pillW = Math.min(CANVAS_W - 16, Math.max(116, Math.ceil(textW + padX * 2)))
  const pillH = 78
  const x = (CANVAS_W - pillW) / 2
  const y = (CANVAS_H - pillH) / 2
  const r = pillH / 2

  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + pillW - r, y)
  ctx.arcTo(x + pillW, y, x + pillW, y + r, r)
  ctx.lineTo(x + pillW, y + pillH - r)
  ctx.arcTo(x + pillW, y + pillH, x + pillW - r, y + pillH, r)
  ctx.lineTo(x + r, y + pillH)
  ctx.arcTo(x, y + pillH, x, y + pillH - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x, y, x + r, y, r)
  ctx.closePath()

  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'
  ctx.stroke()

  ctx.font = FONT_SPEC
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, CANVAS_W / 2, CANVAS_H / 2 + 2, maxTextW)
}

const NOOP_RAYCAST = () => null

export default function PlayerNameSprite({
  name,
  position = [0, 2.52, 0],
}: PlayerNameSpriteProps) {
  const { canvas, texture, material } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = CANVAS_W
    c.height = CANVAS_H
    drawNameTag(c, name)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = THREE.ClampToEdgeWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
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
    return { canvas: c, texture: tex, material: mat }
  }, [name])

  useEffect(() => {
    let cancelled = false
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (cancelled) return
        drawNameTag(canvas, name)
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
      scale={[1.84, 0.46, 1]}
      raycast={NOOP_RAYCAST}
      material={material}
    />
  )
}
