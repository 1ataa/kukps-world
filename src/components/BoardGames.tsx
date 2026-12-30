import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { RotateCcw, Trophy, X } from 'lucide-react'
import {
  SEAT_INTERACT_RANGE,
  localPlayerState,
  requireWithinInteractRange,
  sendBoardGamePacket,
  setVirtualMoveInput,
  subscribeBoardGame,
  type BoardGamePacket,
} from '../hooks/usePlayerSync'
import { useAppSettings } from '../hooks/useAppSettings'

export type GameType = 'xo' | 'checkers'

interface TableConfig {
  id: string
  game: GameType
  label: string
  pos: [number, number, number]
}

const TABLES: TableConfig[] = [
  { id: 'xo-1', game: 'xo', label: 'โต๊ะ XO 1', pos: [-5.5, 0, 21.5] },
  { id: 'xo-2', game: 'xo', label: 'โต๊ะ XO 2', pos: [-5.5, 0, 26.2] },
  { id: 'ck-1', game: 'checkers', label: 'หมากฮอส 1', pos: [5.5, 0, 21.5] },
  { id: 'ck-2', game: 'checkers', label: 'หมากฮอส 2', pos: [5.5, 0, 26.2] },
]

// Shared UI state bridge between 3D BoardGamesScene and 2D BoardGameModal
let openTableId: string | null = null
const openListeners = new Set<(id: string | null) => void>()

function setOpenTable(id: string | null) {
  openTableId = id
  if (id) setVirtualMoveInput(0, 0)
  openListeners.forEach((fn) => fn(id))
}

// --- XO helpers ---
type XoCell = 'X' | 'O' | null
type XoBoard = XoCell[]

const XO_WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
]

function createXoBoard(): XoBoard {
  return Array<XoCell>(9).fill(null)
}

function checkXoWinner(board: XoBoard): { winner: string | null; line: number[] | null } {
  for (const line of XO_WIN_LINES) {
    const [a, b, c] = line
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line }
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'draw', line: null }
  }
  return { winner: null, line: null }
}

// --- Thai Checkers (หมากฮอสไทย) helpers ---
type CheckersColor = 'G' | 'R'
interface CheckersPiece {
  c: CheckersColor
  k?: boolean
}
type CheckersBoard = Array<Array<CheckersPiece | null>>

function createCheckersBoard(): CheckersBoard {
  const board: CheckersBoard = Array.from({ length: 8 }, () =>
    Array<CheckersPiece | null>(8).fill(null),
  )
  // Thai Checkers: 8 pieces per side on the back 2 rows (dark squares only)
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 2) board[r][c] = { c: 'R' }
        else if (r > 5) board[r][c] = { c: 'G' }
      }
    }
  }
  return board
}

interface CheckersMove {
  r: number
  c: number
  capture?: [number, number]
}

function getValidMoves(
  board: CheckersBoard,
  row: number,
  col: number,
  capturesOnly = false,
): CheckersMove[] {
  const piece = board[row]?.[col]
  if (!piece) return []

  const moves: CheckersMove[] = []

  if (piece.k) {
    // Flying King (ฮอส): slides any distance diagonally; can capture distant enemy and land on the next empty square
    const dirs: Array<[number, number]> = [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ]
    for (const [dr, dc] of dirs) {
      let nr = row + dr
      let nc = col + dc
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const cell = board[nr][nc]
        if (!cell) {
          if (!capturesOnly) {
            moves.push({ r: nr, c: nc })
          }
          nr += dr
          nc += dc
        } else {
          if (cell.c !== piece.c) {
            const jr = nr + dr
            const jc = nc + dc
            if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !board[jr][jc]) {
              moves.push({ r: jr, c: jc, capture: [nr, nc] })
            }
          }
          break
        }
      }
    }
    return moves
  }

  // Regular piece (เบี้ย): moves and captures forward diagonally
  const dirs: Array<[number, number]> =
    piece.c === 'G'
      ? [
          [-1, -1],
          [-1, 1],
        ]
      : [
          [1, -1],
          [1, 1],
        ]

  for (const [dr, dc] of dirs) {
    const nr = row + dr
    const nc = col + dc
    if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue
    if (!board[nr][nc]) {
      if (!capturesOnly) {
        moves.push({ r: nr, c: nc })
      }
    } else if (board[nr][nc]?.c !== piece.c) {
      const jr = nr + dr
      const jc = nc + dc
      if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !board[jr][jc]) {
        moves.push({ r: jr, c: jc, capture: [nr, nc] })
      }
    }
  }
  return moves
}

function checkCheckersWinner(board: CheckersBoard, nextTurn?: CheckersColor): string | null {
  let gCount = 0
  let rCount = 0
  let nextHasMove = false

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (!p) continue
      if (p.c === 'G') gCount++
      else if (p.c === 'R') rCount++
      if (nextTurn && p.c === nextTurn && !nextHasMove) {
        if (getValidMoves(board, r, c).length > 0) {
          nextHasMove = true
        }
      }
    }
  }
  if (rCount === 0) return 'G'
  if (gCount === 0) return 'R'
  if (nextTurn && !nextHasMove) {
    return nextTurn === 'G' ? 'R' : 'G'
  }
  return null
}

// Per-table state store synced via LiveKit
interface TableState {
  board: XoBoard | CheckersBoard
  turn: string
  winner: string | null
  lastMoveBy?: string
  seq: number
}

const tableStates = new Map<string, TableState>()
function getTableState(table: TableConfig): TableState {
  let s = tableStates.get(table.id)
  if (!s) {
    s = {
      board: table.game === 'xo' ? createXoBoard() : createCheckersBoard(),
      turn: table.game === 'xo' ? 'X' : 'G',
      winner: null,
      seq: 0,
    }
    tableStates.set(table.id, s)
  }
  return s
}

const CONFETTI_COLORS = ['#059669', '#f43f5e', '#f59e0b', '#38bdf8', '#a855f7']

/**
 * 3D low-poly XO & Checkers tables placed on the open meadow near spawn.
 */
export function BoardGamesScene() {
  const { isPhotoMode } = useAppSettings()
  const [nearestId, setNearestId] = useState<string | null>(null)
  const nearestRef = useRef<string | null>(null)

  useFrame(() => {
    let closest: string | null = null
    let bestDist = SEAT_INTERACT_RANGE
    for (const table of TABLES) {
      const dx = localPlayerState.x - table.pos[0]
      const dz = localPlayerState.z - table.pos[2]
      const dist = Math.hypot(dx, dz)
      if (dist <= bestDist) {
        bestDist = dist
        closest = table.id
      }
    }
    if (closest !== nearestRef.current) {
      nearestRef.current = closest
      setNearestId(closest)
    }
  })

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (e.code === 'KeyE' && nearestRef.current) {
        setOpenTable(openTableId === nearestRef.current ? null : nearestRef.current)
      } else if (e.code === 'Escape' && openTableId) {
        setOpenTable(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <group>
      {TABLES.map((table) => {
        const isNear = nearestId === table.id
        const isXo = table.game === 'xo'
        return (
          <group
            key={table.id}
            position={table.pos}
            onClick={(e) => {
              e.stopPropagation()
              if (!requireWithinInteractRange(table.pos[0], table.pos[2], SEAT_INTERACT_RANGE)) {
                return
              }
              setOpenTable(table.id)
            }}
          >
            {/* Table top */}
            <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.55, 0.12, 1.55]} />
              <meshStandardMaterial color="#d29c6e" roughness={0.85} flatShading />
            </mesh>
            {/* Tabletop board accent */}
            <mesh position={[0, 0.795, 0]} receiveShadow>
              <boxGeometry args={[1.15, 0.03, 1.15]} />
              <meshStandardMaterial
                color={isXo ? '#ecfdf5' : '#fef3c7'}
                roughness={0.8}
                flatShading
              />
            </mesh>
            {isXo ? (
              <>
                {[-0.19, 0.19].map((p) => (
                  <mesh key={`v${p}`} position={[p, 0.815, 0]}>
                    <boxGeometry args={[0.04, 0.015, 1.0]} />
                    <meshStandardMaterial color="#059669" roughness={0.7} />
                  </mesh>
                ))}
                {[-0.19, 0.19].map((p) => (
                  <mesh key={`h${p}`} position={[0, 0.815, p]}>
                    <boxGeometry args={[1.0, 0.015, 0.04]} />
                    <meshStandardMaterial color="#059669" roughness={0.7} />
                  </mesh>
                ))}
              </>
            ) : (
              <>
                {[-0.3, 0, 0.3].map((r) =>
                  [-0.3, 0, 0.3].map((c) => (
                    <mesh key={`${r}-${c}`} position={[r, 0.815, c]}>
                      <boxGeometry args={[0.2, 0.015, 0.2]} />
                      <meshStandardMaterial color="#065f46" roughness={0.75} />
                    </mesh>
                  )),
                )}
              </>
            )}

            {/* Table legs */}
            {[
              [-0.6, 0.36, -0.6],
              [0.6, 0.36, -0.6],
              [-0.6, 0.36, 0.6],
              [0.6, 0.36, 0.6],
            ].map((leg, i) => (
              <mesh key={i} position={leg as [number, number, number]} castShadow>
                <boxGeometry args={[0.12, 0.72, 0.12]} />
                <meshStandardMaterial color="#8f6b50" roughness={0.9} flatShading />
              </mesh>
            ))}

            {/* Two side benches */}
            {[-1.12, 1.12].map((bz) => (
              <group key={bz} position={[0, 0, bz]}>
                <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
                  <boxGeometry args={[1.3, 0.1, 0.42]} />
                  <meshStandardMaterial color="#c99162" roughness={0.85} flatShading />
                </mesh>
                <mesh position={[-0.48, 0.18, 0]} castShadow>
                  <boxGeometry args={[0.1, 0.36, 0.32]} />
                  <meshStandardMaterial color="#6e7f72" roughness={0.75} />
                </mesh>
                <mesh position={[0.48, 0.18, 0]} castShadow>
                  <boxGeometry args={[0.1, 0.36, 0.32]} />
                  <meshStandardMaterial color="#6e7f72" roughness={0.75} />
                </mesh>
              </group>
            ))}

            {!isPhotoMode &&
              isNear &&
              !openTableId &&
              localPlayerState.emote !== 'sit' &&
              !localPlayerState.currentSeatId &&
              !localPlayerState.ridingId && (
              <Html
                position={[0, 1.55, 0]}
                center
                distanceFactor={10}
                occlude={false}
                zIndexRange={[90, 0]}
                style={{ pointerEvents: 'auto', userSelect: 'none', WebkitUserSelect: 'none' }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (!requireWithinInteractRange(table.pos[0], table.pos[2], SEAT_INTERACT_RANGE)) {
                      return
                    }
                    setOpenTable(table.id)
                  }}
                  style={{
                    display: 'inline-block',
                    padding: '4px 11px',
                    borderRadius: 999,
                    background: 'rgba(255, 255, 255, 0.94)',
                    border: '1px solid rgba(5, 150, 105, 0.4)',
                    color: '#059669',
                    fontSize: 12,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.14)',
                    pointerEvents: 'auto',
                    cursor: 'pointer',
                  }}
                >
                  [E] เล่น{isXo ? ' XO' : 'หมากฮอส'}
                </div>
              </Html>
            )}
          </group>
        )
      })}
    </group>
  )
}

/**
 * 2D modal overlay for playing XO or Checkers synced via LiveKit DataChannel.
 */
export function BoardGameModal() {
  const [activeId, setActiveId] = useState<string | null>(openTableId)
  const [, forceTick] = useState(0)
  const [selected, setSelected] = useState<[number, number] | null>(null)
  const [chainPos, setChainPos] = useState<[number, number] | null>(null)
  const [lastKey, setLastKey] = useState<string>('')

  useEffect(() => {
    const onOpen = (id: string | null) => {
      setActiveId(id)
      setSelected(null)
      setChainPos(null)
    }
    openListeners.add(onOpen)

    const unsubGame = subscribeBoardGame((pkt: BoardGamePacket) => {
      const table = TABLES.find((t) => t.id === pkt.tableId)
      if (!table) return
      const cur = getTableState(table)
      tableStates.set(table.id, {
        board: pkt.board as XoBoard | CheckersBoard,
        turn: pkt.turn,
        winner: pkt.winner,
        lastMoveBy: pkt.lastMoveBy,
        seq: cur.seq + 1,
      })
      setSelected(null)
      setChainPos(null)
      forceTick((n) => n + 1)
    })

    return () => {
      openListeners.delete(onOpen)
      unsubGame()
    }
  }, [])

  const table = TABLES.find((t) => t.id === activeId)
  if (!table) return null
  const state = getTableState(table)

  const commitState = (nextBoard: XoBoard | CheckersBoard, nextTurn: string, winner: string | null) => {
    const mover = localPlayerState.name || 'ผู้เล่น'
    tableStates.set(table.id, {
      board: nextBoard,
      turn: nextTurn,
      winner,
      lastMoveBy: mover,
      seq: state.seq + 1,
    })
    sendBoardGamePacket({
      tableId: table.id,
      game: table.game,
      board: nextBoard,
      turn: nextTurn,
      winner,
      lastMoveBy: mover,
    })
    forceTick((n) => n + 1)
  }

  const resetGame = () => {
    setSelected(null)
    setChainPos(null)
    setLastKey('')
    if (table.game === 'xo') {
      commitState(createXoBoard(), 'X', null)
    } else {
      commitState(createCheckersBoard(), 'G', null)
    }
  }

  // XO move handler
  const handleXoClick = (idx: number) => {
    const board = state.board as XoBoard
    if (state.winner || board[idx]) return
    const next = [...board]
    next[idx] = state.turn as 'X' | 'O'
    const { winner } = checkXoWinner(next)
    setLastKey(`xo-${idx}-${Date.now()}`)
    commitState(next, state.turn === 'X' ? 'O' : 'X', winner)
  }

  // Checkers move handler (Thai Checkers with multi-jump chain capture)
  const ckBoard = state.board as CheckersBoard
  const activeSelected = chainPos ?? selected
  const validMoves = activeSelected
    ? getValidMoves(ckBoard, activeSelected[0], activeSelected[1], Boolean(chainPos))
    : []

  const handleCkClick = (r: number, c: number) => {
    if (state.winner) return
    const move = validMoves.find((m) => m.r === r && m.c === c)
    if (activeSelected && move) {
      const next = ckBoard.map((row) => row.map((cell) => (cell ? { ...cell } : null)))
      const piece = next[activeSelected[0]][activeSelected[1]]!
      const wasKing = Boolean(piece.k)
      next[activeSelected[0]][activeSelected[1]] = null
      if (move.capture) next[move.capture[0]][move.capture[1]] = null
      if (piece.c === 'G' && r === 0) piece.k = true
      if (piece.c === 'R' && r === 7) piece.k = true
      const justPromoted = !wasKing && Boolean(piece.k)
      next[r][c] = piece

      setLastKey(`ck-${r}-${c}-${Date.now()}`)

      // Check for chain capture (multi-jump) if this move captured an enemy
      if (move.capture && !justPromoted) {
        const moreCaptures = getValidMoves(next, r, c, true)
        const immediateWin = checkCheckersWinner(next)
        if (!immediateWin && moreCaptures.length > 0) {
          setChainPos([r, c])
          setSelected([r, c])
          commitState(next, state.turn, null)
          return
        }
      }

      const nextTurn: CheckersColor = state.turn === 'G' ? 'R' : 'G'
      const winner = checkCheckersWinner(next, nextTurn)
      setChainPos(null)
      setSelected(null)
      commitState(next, nextTurn, winner)
      return
    }

    // During a forced chain capture, keep selection locked on the jumping piece
    if (chainPos) return

    const piece = ckBoard[r]?.[c]
    if (piece && piece.c === state.turn) {
      setSelected([r, c])
    } else {
      setSelected(null)
    }
  }

  const xoWinLine =
    table.game === 'xo' ? checkXoWinner(state.board as XoBoard).line : null

  const winnerLabel = (() => {
    if (!state.winner) return null
    if (table.game === 'xo') {
      if (state.winner === 'draw') return 'เสมอ!'
      return `${state.winner} ชนะ!${state.lastMoveBy ? ` (${state.lastMoveBy})` : ''}`
    }
    return `${state.winner === 'G' ? 'สีเขียว' : 'สีชมพู'} ชนะ!${state.lastMoveBy ? ` (${state.lastMoveBy})` : ''}`
  })()

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(15, 23, 42, 0.36)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
      }}
      onClick={() => setOpenTable(null)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: table.game === 'xo' ? 300 : 'min(368px, calc(100vw - 24px))',
          padding: 16,
          borderRadius: 20,
          background: 'rgba(255, 252, 248, 0.96)',
          border: '1px solid rgba(16, 185, 129, 0.35)',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.22)',
          overflow: 'hidden',
        }}
      >
        {/* Lightweight CSS confetti on win */}
        {state.winner && state.winner !== 'draw' && (
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
            {Array.from({ length: 14 }).map((_, i) => (
              <span
                key={`${state.seq}-${i}`}
                className="bg-confetti-piece"
                style={{
                  left: `${(i * 7 + 5) % 94}%`,
                  background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                  animationDelay: `${(i % 5) * 80}ms`,
                }}
              />
            ))}
          </div>
        )}

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#065f46' }}>{table.label}</div>
            <div style={{ fontSize: 12, color: '#4b5563' }}>
              {winnerLabel ? (
                <span className="bg-win-banner" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#d97706', fontWeight: 700 }}>
                  <Trophy size={14} /> {winnerLabel}
                </span>
              ) : (
                <>
                  ตาของ:{' '}
                  <strong style={{ color: state.turn === 'X' || state.turn === 'G' ? '#059669' : '#e11d48' }}>
                    {table.game === 'xo' ? state.turn : state.turn === 'G' ? 'เขียว' : 'ชมพู'}
                  </strong>
                  {chainPos && (
                    <span style={{ marginLeft: 6, color: '#d97706', fontWeight: 700 }}>
                      (กินต่อได้!)
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              onClick={resetGame}
              title="รีเซ็ตเกม"
              style={{
                height: 30,
                padding: '0 10px',
                borderRadius: 999,
                border: '1px solid rgba(16,185,129,0.4)',
                background: '#ecfdf5',
                color: '#047857',
                fontSize: 11,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={12} />
              รีเซ็ต
            </button>
            <button
              type="button"
              onClick={() => setOpenTable(null)}
              aria-label="ปิด"
              style={{
                width: 30,
                height: 30,
                borderRadius: '50%',
                border: 'none',
                background: 'rgba(0,0,0,0.07)',
                color: '#374151',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Board */}
        {table.game === 'xo' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {(state.board as XoBoard).map((cell, idx) => {
              const isWin = xoWinLine?.includes(idx)
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleXoClick(idx)}
                  style={{
                    height: 82,
                    borderRadius: 14,
                    border: isWin ? '2px solid #f59e0b' : '1.5px solid rgba(5, 150, 105, 0.25)',
                    background: isWin ? '#fef3c7' : '#ffffff',
                    fontSize: 34,
                    fontWeight: 800,
                    color: cell === 'X' ? '#059669' : '#e11d48',
                    cursor: cell || state.winner ? 'default' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
                  }}
                >
                  {cell && (
                    <span key={lastKey.startsWith(`xo-${idx}-`) ? lastKey : `static-${idx}-${cell}`} className="bg-pop">
                      {cell}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(8, 1fr)',
              borderRadius: 10,
              overflow: 'hidden',
              border: '2px solid #8f6b50',
            }}
          >
            {ckBoard.map((row, r) =>
              row.map((piece, c) => {
                const isDark = (r + c) % 2 === 1
                const isSelected = activeSelected?.[0] === r && activeSelected?.[1] === c
                const moveTarget = validMoves.find((m) => m.r === r && m.c === c)
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleCkClick(r, c)}
                    style={{
                      aspectRatio: '1 / 1',
                      border: isSelected ? '2px solid #f59e0b' : 'none',
                      padding: 0,
                      background: isDark ? '#5a8f73' : '#f7efe1',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: isDark ? 'pointer' : 'default',
                      position: 'relative',
                    }}
                  >
                    {piece && (
                      <span
                        key={lastKey.startsWith(`ck-${r}-${c}-`) ? lastKey : `p-${r}-${c}-${piece.c}-${piece.k ? 1 : 0}`}
                        className="bg-pop"
                        style={{
                          width: '74%',
                          height: '74%',
                          borderRadius: '50%',
                          background: piece.c === 'G' ? '#059669' : '#e11d48',
                          border: piece.k ? '2.5px solid #fbbf24' : '2px solid rgba(255,255,255,0.8)',
                          boxShadow: piece.k
                            ? '0 0 0 2px rgba(251, 191, 36, 0.85), inset 0 0 0 2px rgba(254, 240, 138, 0.75), 0 2px 6px rgba(0,0,0,0.32)'
                            : '0 2px 5px rgba(0,0,0,0.28)',
                          color: '#fef08a',
                          fontSize: 13,
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {piece.k ? '♛' : ''}
                      </span>
                    )}
                    {!piece && moveTarget && (
                      <span
                        style={{
                          width: moveTarget.capture ? '48%' : '32%',
                          height: moveTarget.capture ? '48%' : '32%',
                          borderRadius: '50%',
                          background: moveTarget.capture
                            ? 'rgba(245, 158, 11, 0.85)'
                            : 'rgba(255, 255, 255, 0.72)',
                        }}
                      />
                    )}
                  </button>
                )
              }),
            )}
          </div>
        )}
      </div>
    </div>
  )
}
