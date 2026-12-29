import { useCallback, useEffect, useRef, useState } from 'react'
import { setVirtualMoveInput } from '../hooks/usePlayerSync'

const BASE_SIZE = 112
const KNOB_SIZE = 48
const MAX_RADIUS = (BASE_SIZE - KNOB_SIZE) / 2
const DEADZONE = 0.08

export default function MobileControls() {
  const baseRef = useRef<HTMLDivElement>(null)
  const pointerIdRef = useRef<number | null>(null)
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  })

  const updateFromClient = useCallback((clientX: number, clientY: number) => {
    const base = baseRef.current
    if (!base) return
    const rect = base.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2

    let dx = clientX - cx
    let dy = clientY - cy
    const dist = Math.hypot(dx, dy)
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS
      dy = (dy / dist) * MAX_RADIUS
    }

    const nx = dx / MAX_RADIUS
    const ny = dy / MAX_RADIUS
    const mag = Math.hypot(nx, ny)
    if (mag < DEADZONE) {
      setVirtualMoveInput(0, 0)
    } else {
      setVirtualMoveInput(nx, ny)
    }
    setKnob({ x: dx, y: dy, active: true })
  }, [])

  const reset = useCallback(() => {
    pointerIdRef.current = null
    setVirtualMoveInput(0, 0)
    setKnob({ x: 0, y: 0, active: false })
  }, [])

  useEffect(() => {
    const onWindowUp = (e: PointerEvent) => {
      if (pointerIdRef.current === e.pointerId) reset()
    }
    window.addEventListener('pointerup', onWindowUp)
    window.addEventListener('pointercancel', onWindowUp)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('pointerup', onWindowUp)
      window.removeEventListener('pointercancel', onWindowUp)
      window.removeEventListener('blur', reset)
    }
  }, [reset])

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    pointerIdRef.current = e.pointerId
    e.currentTarget.setPointerCapture?.(e.pointerId)
    updateFromClient(e.clientX, e.clientY)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return
    e.preventDefault()
    e.stopPropagation()
    updateFromClient(e.clientX, e.clientY)
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return
    e.stopPropagation()
    reset()
  }

  return (
    <div className="mobile-dpad" aria-label="จอยสติ๊กควบคุมการเดิน">
      <div
        ref={baseRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          position: 'relative',
          width: BASE_SIZE,
          height: BASE_SIZE,
          borderRadius: '50%',
          background: 'rgba(255, 255, 255, 0.28)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          border: knob.active
            ? '2px solid rgba(5, 150, 105, 0.65)'
            : '2px solid rgba(255, 255, 255, 0.72)',
          boxShadow: '0 6px 20px rgba(0, 0, 0, 0.12)',
          touchAction: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: KNOB_SIZE,
            height: KNOB_SIZE,
            borderRadius: '50%',
            background: knob.active
              ? 'rgba(236, 253, 245, 0.92)'
              : 'rgba(255, 255, 255, 0.78)',
            border: knob.active
              ? '2px solid #059669'
              : '1.5px solid rgba(255, 255, 255, 0.95)',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.18)',
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
            transition: knob.active ? 'none' : 'transform 120ms ease-out',
            pointerEvents: 'none',
          }}
        />
      </div>
    </div>
  )
}
