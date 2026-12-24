import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { fits, matchesPattern, type Piece, type Point } from '../game/board'
import type { Difficulty, Hint, Stage } from '../game/solver'
import { findHint, generateStage } from '../game/solverClient'
import { toBoard, usePlay } from '../game/usePlay'
import type { Settings } from '../settings'
import { playSnap, playWin } from '../sound'
import type { Block } from '../ui/Board'
import { Pattern, RunScreen } from '../ui/Device'
import { DifficultySelect } from '../ui/DifficultySelect'
import { clock, countMoves, DIFFICULTIES } from '../ui/format'
import { Layout } from '../ui/Layout'
import { TRAY_COLS, TRAY_ROWS } from '../ui/tray'
import { useClock } from '../ui/useClock'

type Phase = 'loading' | 'setup' | 'playing' | 'won'

const starsFor = (moves: number, min: number) => (moves <= min * 1.25 ? 3 : moves <= min * 2 ? 2 : 1)

/** Peças soltas na bandeja, duplas em pé: girar faz parte da montagem. */
const toTray = (pieces: Piece[]): Block[] =>
  pieces.map((p) => ({ ...p, w: Math.min(p.w, p.h), h: Math.max(p.w, p.h), placed: false }))

interface Props {
  settings: Settings
  updateSettings: (patch: Partial<Settings>) => void
  nav: ReactNode
}

export function Solo({ settings, updateSettings, nav }: Props) {
  const { theme, difficulty, solved } = settings
  const [phase, setPhase] = useState<Phase>('loading')
  const [stage, setStage] = useState<Stage | null>(null)
  const { blocks, setBlocks, moves: history, reset, slide, undo } = usePlay()
  const [hint, setHint] = useState<{ hint: Hint; blocks: Block[] } | null>(null)
  const [startedAt, setStartedAt] = useState(0)
  const seconds = useClock(startedAt, phase === 'playing')
  const [tray, setTray] = useState<HTMLElement | null>(null)
  const request = useRef(0)

  const loadStage = useCallback(async (level: Difficulty) => {
    const id = ++request.current
    const next = await generateStage(level)
    if (id !== request.current) return
    setStage(next)
    reset(toTray(next.pieces))
    setPhase('setup')
  }, [reset])

  const firstDifficulty = useRef(difficulty)
  useEffect(() => {
    void loadStage(firstDifficulty.current)
  }, [loadStage])

  function draw(level = difficulty) {
    if (level !== difficulty) updateSettings({ difficulty: level })
    setPhase('loading')
    void loadStage(level)
  }

  function start() {
    reset(toBoard(stage!.pieces))
    setStartedAt(Date.now())
    setPhase('playing')
  }

  function placeBlock(piece: Piece, at: Point | null) {
    setBlocks((all) => all.map((b) => (b.id === piece.id ? { ...piece, ...at, placed: at !== null } : b)))
  }

  function rotate(id: string) {
    const block = blocks.find((b) => b.id === id)!
    if (block.kind !== 'domino') return
    const turned = { ...block, w: block.h, h: block.w }
    const others = blocks.filter((b) => b.placed && b.id !== id)
    // Gira no lugar; se não couber, tenta a casa ao lado; em último caso, volta à bandeja.
    const spot =
      block.placed &&
      [turned, { ...turned, x: turned.x - 1 }, { ...turned, y: turned.y - 1 }].find((t) => fits(t, others))
    playSnap()
    placeBlock(turned, spot || null)
  }

  function handleSlide(id: string, to: Point) {
    if (slide(id, to) === null) return
    setPhase('won')
    updateSettings({ solved: solved + 1 })
    playWin()
  }

  async function askHint() {
    const next = await findHint(blocks)
    if (next) setHint({ hint: next, blocks })
  }

  const placed = blocks.filter((b) => b.placed)
  const ready = phase === 'setup' && stage !== null && matchesPattern(placed, stage.pieces)
  const activeHint = phase === 'playing' && hint?.blocks === blocks ? hint.hint : null
  const moves = history.length
  const level = DIFFICULTIES.findIndex(([d]) => d === difficulty)
  const stars = stage ? '★'.repeat(starsFor(moves, stage.minMoves)).padEnd(3, '☆') : ''
  const stageNumber = phase === 'won' ? solved : solved + 1

  const cancelAction =
    phase === 'playing'
      ? { label: 'Reiniciar fase', run: start }
      : { label: 'Sortear outra fase', run: phase === 'loading' ? undefined : () => draw() }
  const confirmAction =
    phase === 'won'
      ? { label: 'Próxima fase', run: () => draw() }
      : { label: 'Começar', run: ready ? start : undefined }
  const shiftLevel = (step: number) => {
    const target = DIFFICULTIES[level + step]
    return target && phase !== 'loading' ? () => draw(target[0]) : undefined
  }

  return (
    <Layout
      nav={nav}
      title={
        <>
          Fase {stageNumber}
          <span className="ml-2 hidden font-medium opacity-75 min-[400px]:inline">{DIFFICULTIES[level][1]}</span>
        </>
      }
      screen={
        <>
          {phase === 'loading' && <span className="m-auto">Sorteando…</span>}
          {phase === 'setup' && stage && (
            <>
              <div className="min-h-0 flex-1">
                <Pattern pattern={stage.pieces} blocks={blocks} />
              </div>
              {ready ? (
                <span className="text-[#7dff8a]">Aperte ○</span>
              ) : (
                <span>
                  {placed.length}/{blocks.length} peças
                </span>
              )}
            </>
          )}
          {phase === 'playing' && <RunScreen moves={moves} seconds={seconds} />}
          {phase === 'won' && (
            <div className="m-auto space-y-2 text-center">
              <div className="font-sans text-2xl leading-none text-[#ffd23f]">{stars}</div>
              <div className="text-[#7dff8a]">Resolvida!</div>
              <div>Aperte ○</div>
            </div>
          )}
        </>
      }
      pad={{
        up:
          phase === 'playing'
            ? { label: 'Dica', run: askHint }
            : { label: 'Mais difícil', run: shiftLevel(1) },
        down:
          phase === 'playing'
            ? { label: 'Desfazer', run: moves ? undo : undefined }
            : { label: 'Mais fácil', run: shiftLevel(-1) },
        cancel: cancelAction,
        confirm: confirmAction,
      }}
      board={{
        blocks,
        mode: phase === 'setup' ? 'setup' : phase === 'playing' ? 'play' : 'locked',
        theme,
        tray,
        hint: activeHint,
        onPlace: placeBlock,
        onRotate: rotate,
        onSlide: handleSlide,
      }}
    >
      {(phase === 'loading' || phase === 'setup') && (
        <>
          <div
            ref={setTray}
            className="w-full"
            style={{ aspectRatio: `${TRAY_COLS} / ${TRAY_ROWS}` }}
          />
          <div>
            <h2 className="hidden text-2xl font-bold lg:block">{ready ? 'Tudo no lugar' : 'Monte a fase'}</h2>
            <p className="text-center text-xs min-[350px]:text-sm lg:hidden">
              {ready ? 'Tudo no lugar. Pode começar!' : 'Copie o padrão. Toque na peça dupla para girar.'}
            </p>
            <p className="mt-1 hidden lg:block">
              {ready
                ? 'Comece quando quiser. O relógio dispara no início.'
                : 'Arraste as peças para o tabuleiro e copie o padrão do visor. Toque numa peça dupla para girar, ou aperte R com ela na mão.'}
            </p>
          </div>
          <div className="hidden grid-cols-3 gap-2 lg:grid" role="group" aria-label="Dificuldade">
            {DIFFICULTIES.map(([d, name]) => (
              <button
                key={d}
                type="button"
                aria-pressed={d === difficulty}
                disabled={phase === 'loading'}
                onClick={() => draw(d)}
                className={`action px-2! ${d === difficulty ? 'ring-2 ring-(--shell-ink) ring-inset' : ''}`}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="flex gap-2 *:flex-auto lg:mt-auto lg:*:flex-1">
            <DifficultySelect
                    className="lg:hidden"
                    value={difficulty}
                    disabled={phase === 'loading'}
                    onChange={draw}
                  />
            <button type="button" className="action" disabled={phase === 'loading'} onClick={() => draw()}>
              Sortear<span className="hidden lg:inline"> outra</span>
            </button>
            {ready ? (
              <button type="button" className="action action-primary" onClick={start}>
                Começar
              </button>
            ) : (
              <button
                type="button"
                className="action"
                disabled={phase === 'loading'}
                onClick={() => setBlocks(toBoard(stage!.pieces))}
              >
                Montar para mim
              </button>
            )}
          </div>
        </>
      )}

      {phase === 'playing' && stage && (
        <>
          <div>
            <h2 className="text-lg font-bold lg:text-2xl">Leve a peça principal à saída</h2>
            <p className="mt-1 text-sm lg:hidden">Cubra a área tracejada. Mínimo: {stage.minMoves} movimentos.</p>
            <p className="mt-1 hidden lg:block">
              Deslize as peças pelas casas livres até ela cobrir a área tracejada, embaixo no centro. Dá para
              resolver em {stage.minMoves} movimentos.
            </p>
            <p className="min-h-6 font-semibold lg:mt-3" aria-live="polite">
              {activeHint &&
                (activeHint.remaining === 1 ? 'Falta 1 movimento' : `Faltam ${activeHint.remaining} movimentos`)}
            </p>
          </div>
          <div className="flex gap-2 *:flex-auto max-lg:*:px-1 lg:mt-auto lg:grid lg:grid-cols-2">
            <button type="button" className="action action-primary" onClick={askHint}>
              Dica
            </button>
            <button type="button" className="action" disabled={!moves} onClick={undo}>
              Desfazer
            </button>
            <button type="button" className="action" onClick={start}>
              Reiniciar
            </button>
            <button type="button" className="action" onClick={() => draw()}>
              Nova fase
            </button>
          </div>
        </>
      )}

      {phase === 'won' && stage && (
        <>
          <div>
            <h2 className="text-lg font-bold lg:text-2xl">Fase resolvida</h2>
            <p className="my-2 text-4xl leading-none" aria-label={`${starsFor(moves, stage.minMoves)} de 3 estrelas`}>
              {stars}
            </p>
            <p className="text-sm lg:text-base">
              {countMoves(moves)} em {clock(seconds)}. O mínimo era{' '}
              {stage.minMoves}.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 lg:mt-auto">
            <button type="button" className="action" onClick={start}>
              Jogar de novo
            </button>
            <button type="button" className="action action-primary" onClick={() => draw()}>
              Próxima fase
            </button>
          </div>
        </>
      )}
    </Layout>
  )
}
