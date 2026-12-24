import { useCallback, useEffect, useRef, useState } from 'react'
import { fits, matchesPattern, type Piece, type Point } from '../game/board'
import { challengeOf, modeOf, type Challenge, type Mode } from '../game/challenge'
import type { Difficulty, Hint, Stage } from '../game/solver'
import { findHint, generateStage } from '../game/solverClient'
import { toBoard, usePlay } from '../game/usePlay'
import type { Settings } from '../settings'
import { playSnap, playWin } from '../sound'
import type { Block } from '../ui/Board'
import { Pattern, RunScreen } from '../ui/Device'
import { DifficultySelect } from '../ui/DifficultySelect'
import { clock, countMoves, DIFFICULTIES } from '../ui/format'
import { Layout, type Nav } from '../ui/Layout'
import { LevelPicker } from '../ui/LevelPicker'
import { ModeButton } from '../ui/ModeButton'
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
  nav: Nav
}

export function Solo({ settings, updateSettings, nav }: Props) {
  const { theme, mode, difficulty, solved } = settings
  const numbers = mode === 'numbers'
  const [phase, setPhase] = useState<Phase>('loading')
  const [stage, setStage] = useState<Stage | null>(null)
  const { blocks, setBlocks, moves: history, reset, slide, undo } = usePlay()
  const [hint, setHint] = useState<{ hint: Hint; blocks: Block[] } | null>(null)
  /** `null` até a primeira peça ser arrastada. */
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const seconds = useClock(startedAt, phase === 'playing' && startedAt !== null)
  const [tray, setTray] = useState<HTMLElement | null>(null)
  const request = useRef(0)

  const loadStage = useCallback(async (challenge: Challenge) => {
    const id = ++request.current
    const next = await generateStage(challenge)
    if (id !== request.current) return
    setStage(next)
    if (modeOf(challenge) === 'numbers') {
      // Os números já vêm no tabuleiro: não há padrão para montar.
      reset(toBoard(next.pieces))
      setStartedAt(null)
      setPhase('playing')
    } else {
      reset(toTray(next.pieces))
      setPhase('setup')
    }
  }, [reset])

  const firstChallenge = useRef(challengeOf(mode, difficulty))
  useEffect(() => {
    void loadStage(firstChallenge.current)
  }, [loadStage])

  function draw(level: Difficulty = difficulty, nextMode: Mode = mode) {
    updateSettings({ difficulty: level, mode: nextMode })
    setPhase('loading')
    void loadStage(challengeOf(nextMode, level))
  }

  /** Deixa a fase pronta para jogar; o relógio espera o primeiro arrasto. */
  function play(assembled = toBoard(stage!.pieces)) {
    reset(assembled)
    setStartedAt(null)
    setPhase('playing')
  }

  function placeBlock(piece: Piece, at: Point | null) {
    const next = blocks.map((b) => (b.id === piece.id ? { ...piece, ...at, placed: at !== null } : b))
    if (matchesPattern(next.filter((b) => b.placed), stage!.pieces)) play(next)
    else setBlocks(next)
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

  function handleSlide(id: string, to: Point, pushed: Piece[]) {
    if (slide(id, to, pushed) === null) return
    setPhase('won')
    updateSettings({ solved: solved + 1 })
    playWin()
  }

  async function askHint() {
    const next = await findHint(blocks)
    if (next) setHint({ hint: next, blocks })
  }

  const placed = blocks.filter((b) => b.placed)
  const activeHint = phase === 'playing' && hint?.blocks === blocks ? hint.hint : null
  const moves = history.length
  const level = DIFFICULTIES.findIndex(([d]) => d === difficulty)
  // Sem o mínimo conhecido, não há como dar estrelas.
  const starCount = stage?.minMoves ? starsFor(moves, stage.minMoves) : 0
  const stars = '★'.repeat(starCount).padEnd(3, '☆')
  const stageNumber = phase === 'won' ? solved : solved + 1

  const cancelAction =
    phase === 'playing'
      ? { label: 'Reiniciar fase', run: () => play() }
      : { label: 'Sortear outra fase', run: phase === 'loading' ? undefined : () => draw() }
  const confirmAction =
    phase === 'won'
      ? { label: 'Próxima fase', run: () => draw() }
      : { label: 'Montar para mim', run: phase === 'setup' ? () => play() : undefined }
  const shiftLevel = (step: number) => {
    const target = DIFFICULTIES[level + step]
    return target && phase !== 'loading' ? () => draw(target[0]) : undefined
  }

  return (
    <Layout
      nav={
        <div className="flex items-center">
          <ModeButton mode={mode} onChange={(next) => draw(difficulty, next)} />
          {nav()}
        </div>
      }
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
              <span>
                {placed.length}/{blocks.length} peças
              </span>
            </>
          )}
          {phase === 'playing' && <RunScreen moves={moves} seconds={seconds} />}
          {phase === 'won' && (
            <div className="m-auto space-y-2 text-center">
              {starCount > 0 && <div className="font-sans text-2xl leading-none text-[#ffd23f]">{stars}</div>}
              <div className="text-[#7dff8a]">Resolvida!</div>
              <div>Aperte ○</div>
            </div>
          )}
        </>
      }
      pad={{
        up:
          phase === 'playing'
            ? numbers
              ? { label: 'Sem dicas nos números' }
              : { label: 'Dica', run: askHint }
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
        onDrag: () => setStartedAt((at) => at ?? Date.now()),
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
            <h2 className="hidden text-2xl font-bold lg:block">Monte a fase</h2>
            <p className="text-center text-xs min-[350px]:text-sm lg:hidden">
              Copie o padrão. Toque na peça dupla para girar.
            </p>
            <p className="mt-1 hidden lg:block">
              Arraste as peças para o tabuleiro e copie o padrão do visor. Toque numa peça dupla para girar, ou
              aperte R com ela na mão.
            </p>
          </div>
          <LevelPicker
              className="hidden lg:grid"
              value={difficulty}
              disabled={phase === 'loading'}
              onChange={(level) => draw(level)}
            />
          <div className="flex gap-2 *:flex-auto lg:mt-auto lg:*:flex-1">
            <DifficultySelect
                    className="lg:hidden"
                    value={difficulty}
                    disabled={phase === 'loading'}
                    onChange={(level) => draw(level)}
                  />
            <button type="button" className="action" disabled={phase === 'loading'} onClick={() => draw()}>
              Sortear<span className="hidden lg:inline"> outra</span>
            </button>
            <button type="button" className="action" disabled={phase === 'loading'} onClick={() => play()}>
              Montar para mim
            </button>
          </div>
        </>
      )}

      {phase === 'playing' && numbers && (
        <>
          <div>
            <h2 className="text-lg font-bold lg:text-2xl">Ponha de 1 a 15 em ordem</h2>
            <p className="mt-1 text-sm lg:text-base">
              Toque ou arraste para a casa vazia. Dá para mover a fileira toda de uma vez.
            </p>
          </div>
          <LevelPicker className="hidden lg:grid" value={difficulty} onChange={(level) => draw(level)} />
          <div className="flex gap-2 *:flex-auto max-lg:*:px-1 lg:mt-auto">
            <DifficultySelect className="lg:hidden" value={difficulty} onChange={(level) => draw(level)} />
            <button type="button" className="action" disabled={!moves} onClick={undo}>
              Desfazer
            </button>
            <button type="button" className="action" onClick={() => play()}>
              Reiniciar
            </button>
            <button type="button" className="action" onClick={() => draw()}>
              Nova<span className="hidden lg:inline"> fase</span>
            </button>
          </div>
        </>
      )}

      {phase === 'playing' && !numbers && stage && (
        <>
          <div>
            <h2 className="text-lg font-bold lg:text-2xl">Leve a peça principal à saída</h2>
            <p className="mt-1 text-sm lg:hidden">Cubra a área tracejada. Mínimo: {stage.minMoves} movimentos.</p>
            <p className="mt-1 hidden lg:block">
              Deslize as peças pelas casas livres até ela cobrir a área tracejada, embaixo no centro. Dá para
              resolver em {stage.minMoves} movimentos.
            </p>
            <p className="min-h-6 font-semibold lg:mt-3" aria-live="polite">
              {activeHint
                ? activeHint.remaining === 1
                  ? 'Falta 1 movimento'
                  : `Faltam ${activeHint.remaining} movimentos`
                : startedAt === null && 'Arraste uma peça para começar.'}
            </p>
          </div>
          <div className="flex gap-2 *:flex-auto max-lg:*:px-1 lg:mt-auto lg:grid lg:grid-cols-2">
            <button type="button" className="action action-primary" onClick={askHint}>
              Dica
            </button>
            <button type="button" className="action" disabled={!moves} onClick={undo}>
              Desfazer
            </button>
            <button type="button" className="action" onClick={() => play()}>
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
            {starCount > 0 && (
              <p className="my-2 text-4xl leading-none" aria-label={`${starCount} de 3 estrelas`}>
                {stars}
              </p>
            )}
            <p className="text-sm lg:text-base">
              {countMoves(moves)} em {clock(seconds)}.{stage.minMoves !== null && ` O mínimo era ${stage.minMoves}.`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 lg:mt-auto">
            <button type="button" className="action" onClick={() => play()}>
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
