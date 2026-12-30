import { useCallback, useEffect, useRef, useState } from 'react'
import { setVirtualMoveInput } from '../hooks/usePlayerSync'

const BASE_SIZE = 112
const KNOB_SIZE = 48
const MAX_RADIUS = (BASE_SIZE - KNOB_SIZE) / 2
const DEADZONE = 0.08

interface JoystickState {
  active: boolean
  originX: number
  originY: number
  knobX: number
  knobY: number
}

const INITIAL_STATE: JoystickState = {
  active: false,
  originX: 0,
  originY: 0,
  knobX: 0,
  knobY: 0,
}

export default function MobileControls() {
  const zoneRef = useRef<HTMLDivElement>(null)
  const pointerIdRef = useRef<number | null>(null)
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const [joy, setJoy] = useState<JoystickState>(INITIAL_STATE)

  const updateFromClient = useCallback((clientX: number, clientY: number) => {
    const { x: ox, y: oy } = originRef.current
    let dx = clientX - ox
    let dy = clientY - oy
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

    setJoy({
      active: true,
      originX: ox,
      originY: oy,
      knobX: dx,
      knobY: dy,
    })
  }, [])

  const reset = useCallback(() => {
    pointerIdRef.current = null
    setVirtualMoveInput(0, 0)
    setJoy(INITIAL_STATE)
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
    if (pointerIdRef.current !== null) return
    e.preventDefault()
    e.stopPropagation()
    pointerIdRef.current = e.pointerId
    e.currentTarget.setPointerCapture?.(e.pointerId)
    originRef.current = { x: e.clientX, y: e.clientY }
    setVirtualMoveInput(0, 0)
    setJoy({
      active: true,
      originX: e.clientX,
      originY: e.clientY,
      knobX: 0,
      knobY: 0,
    })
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

  const basePositionStyle: React.CSSProperties = joy.active
    ? {
        position: 'fixed',
        left: joy.originX - BASE_SIZE / 2,
        top: joy.originY - BASE_SIZE / 2,
        opacity: 0.86,
      }
    : {
        position: 'absolute',
        left: 20,
        bottom: 20,
        opacity: 0.52,
      }

  return (
    <div
      ref={zoneRef}
      className="mobile-dpad"
      aria-label="จอยสติ๊กควบคุมการเดิน"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        style={{
          ...basePositionStyle,
          width: BASE_SIZE,
          height: BASE_SIZE,
          borderRadius: '50%',
          background: 'rgba(15, 23, 42, 0.24)',
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
          border: joy.active
            ? '1.5px solid rgba(110, 231, 183, 0.55)'
            : '1.5px solid rgba(255, 255, 255, 0.36)',
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.12)',
          touchAction: 'none',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          transition: joy.active ? 'none' : 'opacity 140ms ease-out',
        }}
      >
        <div
          style={{
            width: KNOB_SIZE,
            height: KNOB_SIZE,
            borderRadius: '50%',
            background: joy.active
              ? 'rgba(236, 253, 245, 0.68)'
              : 'rgba(255, 255, 255, 0.44)',
            border: joy.active
              ? '1.5px solid rgba(52, 168, 130, 0.85)'
              : '1px solid rgba(255, 255, 255, 0.62)',
            boxShadow: '0 3px 10px rgba(0, 0, 0, 0.14)',
            transform: `translate3d(${joy.knobX}px, ${joy.knobY}px, 0)`,
            transition: joy.active ? 'none' : 'transform 120ms ease-out',
            pointerEvents: 'none',
          }}
        />
      </div>
    </div>
  )
}
