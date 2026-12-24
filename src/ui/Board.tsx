import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import {
  COLS,
  GOAL,
  hasNumbers,
  magnetSlot,
  nearest,
  packTray,
  pullTowards,
  pushedBy,
  ROWS,
  slideAlong,
  trackFor,
  type Kind,
  type Piece,
  type Point,
  type Track,
} from '../game/board'
import type { Hint } from '../game/solver'
import { playSnap } from '../sound'
import type { Theme } from '../theme'
import { Icon } from './Icon'
import { Keycap } from './Keycap'
import { TRAY_COLS } from './tray'

export interface Block extends Piece {
  /** Falso enquanto a peça está na bandeja. */
  placed: boolean
}

/** Marca que brilha por cima das peças. */
export interface Target extends Point {
  w: number
  h: number
  label?: string
  /** Tipo da peça que deve chegar aqui; mostra o ícone dela. */
  icon?: Kind
}

interface Props {
  blocks: Block[]
  mode: 'setup' | 'play' | 'locked'
  theme: Theme
  tray: HTMLElement | null
  hint: Hint | null
  /** Mostra o gesto da dica com uma mão que arrasta. */
  hand?: boolean
  targets?: Target[]
  /** `null` em `at` devolve a peça à bandeja. */
  onPlace: (piece: Piece, at: Point | null) => void
  onRotate: (id: string) => void
  /** Uma peça que tem para onde ir começou a ser arrastada. */
  onDrag?: () => void
  /** `pushed` traz a nova posição das peças empurradas. */
  onSlide: (id: string, to: Point, pushed: Piece[]) => void
}

interface Metrics {
  cell: number
  tray: Point & { cell: number }
}

interface Grab {
  piece: Piece
  /** Ponto da peça sob o dedo, de 0 a 1 em cada eixo. */
  fx: number
  fy: number
  start: Point
  last: Point
  moved: boolean
  track: Track | null
  /** Casa que está puxando a peça agora. */
  snap: Point | null
}

interface Drag {
  piece: Piece
  pushed: Piece[]
  snap: Point | null
}

const NAMES: Record<Kind, string> = {
  small: 'Peça pequena',
  domino: 'Peça dupla',
  hero: 'Peça principal',
}
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}
const TAP_DISTANCE = 5

const place = (rect: { x: number; y: number; w: number; h: number }) => ({
  left: `${(rect.x / COLS) * 100}%`,
  top: `${(rect.y / ROWS) * 100}%`,
  width: `${(rect.w / COLS) * 100}%`,
  height: `${(rect.h / ROWS) * 100}%`,
})

/** Um eixo do gesto da mão: pousa, aperta, arrasta e solta. */
const center = (from: number, to: number, size: number) =>
  [from, from, from, to, to].map((at) => `${(at / size) * 100}%`)

export function Board({ blocks, mode, theme, tray, hint, hand, targets, onPlace, onRotate, onDrag, onSlide }: Props) {
  const board = useRef<HTMLDivElement>(null)
  const grab = useRef<Grab | null>(null)
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)

  useEffect(() => {
    const measure = () => {
      // O observador ainda pode disparar uma vez enquanto o tabuleiro sai da tela.
      if (!board.current) return
      const b = board.current.getBoundingClientRect()
      const t = tray?.getBoundingClientRect()
      setMetrics({
        cell: b.width / COLS,
        tray: t
          ? { x: t.left - b.left, y: t.top - b.top, cell: t.width / TRAY_COLS }
          : { x: 0, y: 0, cell: b.width / COLS },
      })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(board.current!)
    observer.observe(document.body)
    if (tray) observer.observe(tray)
    return () => observer.disconnect()
  }, [tray])

  const others = (id: string) => blocks.filter((b) => b.placed && b.id !== id)

  /** Atualiza a peça na mão a partir da última posição do ponteiro. */
  function follow(g: Grab) {
    const rect = board.current!.getBoundingClientRect()
    const cell = rect.width / COLS
    let position: Point
    let snap: Point | null
    if (g.track) {
      const target = {
        x: g.piece.x + (g.last.x - g.start.x) / cell,
        y: g.piece.y + (g.last.y - g.start.y) / cell,
      }
      position = slideAlong(g.track, target)
      snap = nearest(position, g.track.nodes)
    } else {
      position = {
        x: (g.last.x - rect.left) / cell - g.fx * g.piece.w,
        y: (g.last.y - rect.top) / cell - g.fy * g.piece.h,
      }
      snap = magnetSlot({ ...g.piece, ...position }, others(g.piece.id))
      if (snap) position = pullTowards(position, snap)
    }
    const before = g.snap
    if (snap && (snap.x !== before?.x || snap.y !== before?.y)) playSnap()
    g.snap = snap
    const pushed = g.track ? pushedBy(g.track, g.piece, position) : []
    setDrag({ piece: { ...g.piece, ...position }, pushed, snap })
  }

  function pickUp(event: React.PointerEvent<HTMLElement>, block: Block) {
    if (mode === 'locked' || block.fixed || event.button !== 0 || grab.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const rect = event.currentTarget.getBoundingClientRect()
    const pointer = { x: event.clientX, y: event.clientY }
    grab.current = {
      piece: block,
      fx: (pointer.x - rect.left) / rect.width,
      fy: (pointer.y - rect.top) / rect.height,
      start: pointer,
      last: pointer,
      moved: false,
      track: mode === 'play' ? trackFor(block, blocks) : null,
      snap: block.placed ? { x: block.x, y: block.y } : null,
    }
  }

  function move(event: React.PointerEvent) {
    const g = grab.current
    if (!g) return
    g.last = { x: event.clientX, y: event.clientY }
    if (!g.moved) {
      if (Math.hypot(g.last.x - g.start.x, g.last.y - g.start.y) <= TAP_DISTANCE) return
      g.moved = true
      if (g.track && g.track.nodes.length > 1) onDrag?.()
    }
    follow(g)
  }

  function release() {
    const g = grab.current
    if (!g) return
    grab.current = null
    setDrag(null)
    if (!g.moved) {
      if (!g.track) onRotate(g.piece.id)
      // Nos números há uma só casa vazia, então o toque já diz para onde ir.
      else if (g.piece.number && g.track.nodes.length > 1) {
        const [, to] = g.track.nodes
        playSnap()
        onDrag?.()
        onSlide(g.piece.id, to, pushedBy(g.track, g.piece, to))
      }
    } else if (g.track) {
      if (g.snap) onSlide(g.piece.id, g.snap, pushedBy(g.track, g.piece, g.snap))
    } else {
      onPlace(g.piece, g.snap)
    }
  }

  function cancel() {
    grab.current = null
    setDrag(null)
  }

  function handleKey(event: React.KeyboardEvent, block: Block) {
    const g = grab.current
    if (event.key.toLowerCase() === 'r' && mode === 'setup') {
      if (g?.moved && g.piece.kind === 'domino') {
        g.piece = { ...g.piece, w: g.piece.h, h: g.piece.w }
        ;[g.fx, g.fy] = [g.fy, g.fx]
        follow(g)
      } else if (!g) onRotate(block.id)
      return
    }
    const arrow = ARROWS[event.key]
    if (!arrow || g || mode !== 'play') return
    event.preventDefault()
    const to = { x: block.x + arrow[0], y: block.y + arrow[1] }
    const track = trackFor(block, blocks)
    if (track.nodes.some((n) => n.x === to.x && n.y === to.y)) {
      playSnap()
      onDrag?.()
      onSlide(block.id, to, pushedBy(track, block, to))
    }
  }

  const { slots } = packTray(blocks, TRAY_COLS)
  const hinted = hint && blocks.find((b) => b.x === hint.from.x && b.y === hint.from.y)

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="well mx-auto w-fit touch-none rounded-[calc(var(--cell)*0.22)] p-1.5"
    >
      <div
        ref={board}
        className="relative"
        style={{ width: 'calc(var(--cell) * 4)', height: 'calc(var(--cell) * 5)' }}
      >
        {!hasNumbers(blocks) && (
          <div
            className="absolute rounded-[calc(var(--cell)*0.2)] border-3 border-dashed border-(--well-ink) opacity-25"
            style={place({ ...GOAL, w: 2, h: 2 })}
          />
        )}
        {mode === 'setup' && drag?.snap && (
          <div className="absolute p-[2px]" style={place({ ...drag.piece, ...drag.snap })}>
            <div className="size-full rounded-[calc(var(--cell)*0.2)] bg-(--well-ink)/30 ring-2 ring-(--well-ink)/70" />
          </div>
        )}

        {metrics &&
          blocks.map((block) => {
            const held = drag?.piece.id === block.id
            const pushed = drag?.pushed.find((p) => p.id === block.id)
            const piece = held ? drag.piece : (pushed ?? block)
            const inTray = !held && !block.placed
            const { cell } = metrics
            const slot = slots[block.id]
            const scale = inTray ? metrics.tray.cell / cell : 1
            const interactive = mode !== 'locked' && !block.fixed
            const name = block.number ? `Peça ${block.number}` : block.fixed ? 'Peça fixa' : NAMES[block.kind]
            return (
              <motion.div
                key={block.id}
                role="button"
                tabIndex={interactive ? 0 : -1}
                aria-label={
                  inTray
                    ? `${name} na bandeja`
                    : `${name}, coluna ${block.x + 1}, linha ${block.y + 1}`
                }
                data-piece={block.kind}
                data-placed={block.placed}
                data-lifted={held && mode === 'setup'}
                className={`absolute top-0 left-0 origin-top-left touch-none rounded-[calc(var(--cell)*0.2)] p-[1.5px] select-none ${
                  interactive ? (held ? 'cursor-grabbing' : 'cursor-grab') : ''
                } ${hinted?.id === block.id && !held ? 'ring-4 ring-(--well-ink)' : ''}`}
                style={{ zIndex: held ? 20 : 10 }}
                initial={false}
                animate={{
                  x: inTray ? metrics.tray.x + slot.x * metrics.tray.cell : piece.x * cell,
                  y: inTray ? metrics.tray.y + slot.y * metrics.tray.cell : piece.y * cell,
                  width: piece.w * cell,
                  height: piece.h * cell,
                  scale,
                }}
                transition={
                  held || pushed
                    ? { type: 'spring', stiffness: 1600, damping: 70, mass: 0.6 }
                    : { type: 'spring', stiffness: 620, damping: 34 }
                }
                onPointerDown={(e) => pickUp(e, block)}
                onPointerMove={move}
                onPointerUp={release}
                onPointerCancel={cancel}
                onKeyDown={(e) => handleKey(e, block)}
              >
                <Keycap kind={block.kind} w={piece.w} h={piece.h} number={block.number} theme={theme} />
              </motion.div>
            )
          })}

        {targets?.map(({ label, icon, ...rect }) => (
          <div
            key={`${rect.x}-${rect.y}-${rect.w}`}
            data-testid="target"
            className="pointer-events-none absolute z-25 p-0.5"
            style={place(rect)}
          >
            <motion.div
              className="size-full rounded-[calc(var(--cell)*0.2)] border-3 border-[#ffd23f] shadow-[0_0_0_1.5px_#0009,inset_0_0_0_1.5px_#0009,0_0_12px_#ffd23f]"
              animate={{ opacity: [1, 0.35, 1], scale: [1, 0.94, 1] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
            />
            {icon && (
              <span
                className="absolute -top-1 -left-1 size-[calc(var(--cell)*0.36)] rounded-md p-[calc(var(--cell)*0.06)] shadow-[0_0_0_2px_#ffd23f,0_0_0_3.5px_#0009]"
                style={{ background: `var(--${icon})`, color: `var(--${icon}-ink)` }}
              >
                {/* Com texto gravado, a dupla não mostra ícone: a cor já a identifica. */}
                {(icon !== 'domino' || !theme.label) && <Icon spec={theme.pieces[icon].icon} />}
              </span>
            )}
            {label && (
              <span className="absolute top-0 left-0 rounded-md bg-[#ffd23f] px-1 text-[0.6875rem] leading-4 font-bold text-[#17191a] shadow-[0_0_0_1.5px_#0009]">
                {label}
              </span>
            )}
          </div>
        ))}

        {hint && hinted && !drag && (
          <div
            className="pointer-events-none absolute z-30 p-1"
            style={place({ ...hint.to, w: hinted.w, h: hinted.h })}
          >
            <div className="grid size-full animate-pulse place-items-center rounded-[calc(var(--cell)*0.2)] border-3 border-[#ff4b33] bg-[#ff4b33]/35 text-[length:calc(var(--cell)*0.45)] leading-none font-bold text-white">
              <span
                style={{
                  rotate: `${Math.atan2(hint.to.y - hint.from.y, hint.to.x - hint.from.x)}rad`,
                }}
              >
                ➜
              </span>
            </div>
          </div>
        )}
        {hand && hint && hinted && !drag && (
          <motion.div
            key={`${hinted.id}-${hint.to.x}-${hint.to.y}`}
            aria-hidden
            data-testid="hand"
            className="pointer-events-none absolute z-35 size-[calc(var(--cell)*0.62)] text-white [filter:drop-shadow(1px_0_0_#17191a)_drop-shadow(-1px_0_0_#17191a)_drop-shadow(0_1px_0_#17191a)_drop-shadow(0_-1px_0_#17191a)]"
            initial={{ opacity: 0 }}
            animate={{
              left: center(hint.from.x + hinted.w / 2, hint.to.x + hinted.w / 2, COLS),
              top: center(hint.from.y + hinted.h / 2, hint.to.y + hinted.h / 2, ROWS),
              opacity: [0, 1, 1, 1, 0],
              scale: [1.3, 1, 0.9, 0.9, 1.3],
            }}
            transition={{ duration: 1.8, times: [0, 0.2, 0.3, 0.75, 1], repeat: Infinity, repeatDelay: 0.3 }}
          >
            <Icon spec="hand" />
          </motion.div>
        )}
      </div>
    </div>
  )
}
