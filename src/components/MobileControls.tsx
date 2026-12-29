import { useCallback, useEffect, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react'
import { setVirtualMoveInput } from '../hooks/usePlayerSync'

type Direction = 'up' | 'down' | 'left' | 'right'

const DIR_VECTORS: Record<Direction, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
}

export default function MobileControls() {
  const [activeDir, setActiveDir] = useState<Direction | null>(null)

  const press = useCallback((dir: Direction) => {
    const [x, z] = DIR_VECTORS[dir]
    setVirtualMoveInput(x, z)
    setActiveDir(dir)
  }, [])

  const release = useCallback(() => {
    setVirtualMoveInput(0, 0)
    setActiveDir(null)
  }, [])

  // Safety reset so touch/drag moving off-button never gets stuck walking
  useEffect(() => {
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('blur', release)
    }
  }, [release])

  const btnStyle = (dir: Direction): React.CSSProperties => ({
    width: 40,
    height: 40,
    borderRadius: 12,
    border: activeDir === dir ? '1.5px solid #059669' : '1px solid rgba(255, 255, 255, 0.9)',
    background: activeDir === dir ? 'rgba(209, 250, 229, 0.92)' : 'rgba(255, 251, 245, 0.78)',
    backdropFilter: 'blur(8px)',
    WebkitBackdropFilter: 'blur(8px)',
    color: activeDir === dir ? '#047857' : '#36453b',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    touchAction: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
    boxShadow: '0 4px 12px rgba(74, 110, 128, 0.16)',
    cursor: 'pointer',
  })

  const bind = (dir: Direction) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault()
      press(dir)
    },
    onPointerUp: release,
    onPointerCancel: release,
    onPointerLeave: release,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })

  return (
    <div className="mobile-dpad" aria-label="ปุ่มควบคุมการเดิน">
      <div className="dpad-row">
        <button type="button" aria-label="เดินขึ้น" style={btnStyle('up')} {...bind('up')}>
          <ChevronUp size={20} />
        </button>
      </div>
      <div className="dpad-row">
        <button type="button" aria-label="เดินซ้าย" style={btnStyle('left')} {...bind('left')}>
          <ChevronLeft size={20} />
        </button>
        <div style={{ width: 40, height: 40 }} />
        <button type="button" aria-label="เดินขวา" style={btnStyle('right')} {...bind('right')}>
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="dpad-row">
        <button type="button" aria-label="เดินลง" style={btnStyle('down')} {...bind('down')}>
          <ChevronDown size={20} />
        </button>
      </div>
    </div>
  )
}
