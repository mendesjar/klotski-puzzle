import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { COLS, matchesPattern, type Piece, type Point } from '../game/board'
import type { Mode } from '../game/challenge'
import { meets, type Goal } from '../game/goal'
import type { Difficulty, Hint } from '../game/solver'
import { findHint } from '../game/solverClient'
import { toBoard, toTray, turn, usePlay } from '../game/usePlay'
import { LESSONS, type Lesson } from '../learn/lessons'
import { loadProgress, saveProgress, savedSteps } from '../learn/progress'
import type { Settings } from '../settings'
import { playGood, playLoss, playSnap, playWin } from '../sound'
import type { Theme } from '../theme'
import type { Block, Target } from '../ui/Board'
import { Confetti } from '../ui/Confetti'
import { Pattern } from '../ui/Device'
import { DIFFICULTIES, MODES } from '../ui/format'
import { Icon } from '../ui/Icon'
import { Layout, type Nav } from '../ui/Layout'
import { TRAY_COLS, TRAY_ROWS } from '../ui/tray'
import { Tutor } from '../ui/Tutor'

interface Props {
  settings: Settings
  updateSettings: (patch: Partial<Settings>) => void
  nav: Nav
  onPractice: (mode: Mode, difficulty: Difficulty) => void
}

/** Sem mexer por este tempo (ms), o botão de ajuda chama a atenção. */
const IDLE = 12_000

const levelName = (difficulty: Difficulty) => DIFFICULTIES.find(([d]) => d === difficulty)![1]

const LEVEL_COLOR: Record<Difficulty, 'small' | 'domino' | 'hero'> = { easy: 'small', medium: 'domino', hard: 'hero' }

const WIGGLE = { rotate: [0, -2, 2, -2, 0], scale: [1, 1.05, 1.05, 1.05, 1] }
const WIGGLE_TIMING = { duration: 0.6, repeat: Infinity, repeatDelay: 1.2 }

export function Learn({ settings, updateSettings, nav, onPractice }: Props) {
  const { theme, lessons: learned } = settings
  const [index, setIndex] = useState<number | null>(null)

  if (index === null) return <Menu theme={theme} learned={learned} nav={nav()} onPick={setIndex} />

  const lesson = LESSONS[index]
  return (
    <Class
      key={lesson.id}
      number={index + 1}
      lesson={lesson}
      theme={theme}
      nav={nav({ label: 'Aulas', hint: 'Voltar à lista de aulas', run: () => setIndex(null) })}
      onLearned={() => {
        if (!learned.includes(lesson.id)) updateSettings({ lessons: [...learned, lesson.id] })
      }}
      onNext={() => setIndex(index + 1 < LESSONS.length ? index + 1 : null)}
      onPractice={() => onPractice(lesson.mode, lesson.difficulty)}
    />
  )
}

function greet(learned: number, next: number, step: number) {
  if (next < 0) return 'Você fez todas as aulas! Escolha uma para rever ou vá jogar solo.'
  if (step) return `Que bom te ver! Você parou no passo ${step + 1} da Aula ${next + 1}. Vamos continuar?`
  if (!learned) return 'Oi! Vou te ensinar a jogar, do fácil ao difícil. Toque na Aula 1 para começar!'
  return `Que bom te ver! A próxima é a Aula ${next + 1}: ${LESSONS[next].name}.`
}

interface MenuProps {
  theme: Theme
  learned: string[]
  nav: React.ReactNode
  onPick: (index: number) => void
}

function Menu({ theme, learned, nav, onPick }: MenuProps) {
  const next = LESSONS.findIndex((l) => !learned.includes(l.id))
  const [stopped] = useState(savedSteps)
  return (
    <div className="flex min-h-dvh flex-col items-center gap-2 px-3 py-2 lg:justify-center lg:gap-6 lg:py-4">
      <header className="flex w-full max-w-md items-center justify-between whitespace-nowrap lg:max-w-3xl">
        <h1 className="text-lg font-bold lg:text-2xl">Aulas</h1>
        {nav}
      </header>
      <main className="shell flex w-full max-w-md flex-col gap-2 rounded-[1.75rem] p-2.5 lg:max-w-3xl lg:gap-4 lg:p-6">
        <Tutor theme={theme} say={greet(learned.length, next, stopped[next])} mood="talk" />
        {(['blocks', 'numbers'] as const).map((mode) => (
          <section key={mode} aria-label={MODES[mode]}>
            <h2 className="mb-1 text-sm font-bold lg:text-base">{MODES[mode]}</h2>
            <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-3 lg:gap-3">
              {LESSONS.map(({ id, name, difficulty, mode: own, steps }, i) => {
                if (own !== mode) return null
                const done = learned.includes(id)
                const color = LEVEL_COLOR[difficulty]
                return (
                  <motion.button
                    key={id}
                    type="button"
                    onClick={() => onPick(i)}
                    aria-label={`Aula ${i + 1}: ${name}, ${levelName(difficulty)}${stopped[i] ? `, parou no passo ${stopped[i] + 1}` : ''}${done ? ', concluída' : ''}`}
                    className="last:odd:max-lg:col-span-2"
                    initial={{ opacity: 0, y: 24, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24, delay: i * 0.05 }}
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <motion.span
                      className="keycap relative flex min-h-13 items-center gap-2 px-2.5 py-1.5 text-left lg:min-h-20 lg:px-4"
                      style={
                        { '--c': `var(--${color})`, '--cell': '56px', color: `var(--${color}-ink)` } as React.CSSProperties
                      }
                      animate={i === next ? WIGGLE : {}}
                      transition={WIGGLE_TIMING}
                    >
                      <span className="w-5 shrink-0 text-center text-xl font-bold lg:w-8 lg:text-3xl">{i + 1}</span>
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block text-[0.8125rem] font-bold lg:text-base">{name}</span>
                        <span className="block text-[0.6875rem] font-medium lg:text-sm">
                          {levelName(difficulty)}
                          {stopped[i] > 0 && ` · passo ${stopped[i] + 1} de ${steps.length}`}
                        </span>
                      </span>
                      {done && (
                        <span className="size-4 shrink-0 lg:size-5">
                          <Icon spec="star" />
                        </span>
                      )}
                    </motion.span>
                  </motion.button>
                )
              })}
            </div>
          </section>
        ))}
      </main>
    </div>
  )
}

/** Marcas no tabuleiro: onde a peça deve chegar ou o que deve ficar livre. */
function targetsOf(goal: Goal, start: Piece[], blocks: Piece[], hint: Hint | null): Target[] {
  if ('place' in goal) {
    const { w, h } = goal.place
    const mover = hint && blocks.find((b) => b.x === hint.from.x && b.y === hint.from.y)
    // Enquanto a dica pede outra peça, marcar o destino desta só confundiria.
    if (mover && (mover.w !== w || mover.h !== h)) return []
    return [{ ...goal.place, icon: w * h === 4 ? 'hero' : 'domino' }]
  }
  if ('clear' in goal) {
    // A marca tem o formato do que precisa sair dali.
    const marks = new Map<string, Target>()
    for (const { x, y } of goal.clear) {
      const over = blocks.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)
      const id = over?.id ?? `${x}-${y}`
      const mark = marks.get(id)
      if (mark) marks.set(id, { ...mark, w: x - mark.x + 1, h: y - mark.y + 1 })
      else marks.set(id, { x, y, w: 1, h: 1 })
    }
    return [...marks.values()]
  }
  return Object.entries(goal.numbers)
    .filter(([n, cell]) => !meets(start, { numbers: { [n]: cell } }))
    .map(([n, cell]) => ({ x: cell % COLS, y: Math.floor(cell / COLS), w: 1, h: 1, label: n }))
}

interface ClassProps {
  number: number
  lesson: Lesson
  theme: Theme
  nav: React.ReactNode
  onLearned: () => void
  onNext: () => void
  onPractice: () => void
}

function Class({ number, lesson, theme, nav, onLearned, onNext, onPractice }: ClassProps) {
  const { steps } = lesson
  const [saved] = useState(() => loadProgress(lesson))
  const [at, setAt] = useState(saved?.step ?? 0)
  const step = steps[at]
  const { goal, build, guided, show, limit } = step
  /** Peças no começo do passo, para recomeçar. */
  const [start, setStart] = useState<Piece[]>(saved?.start ?? steps[0].pieces!)
  const [phase, setPhase] = useState<'doing' | 'done' | 'over'>('doing')
  const { blocks, setBlocks, moves, reset, slide, undo } = usePlay(
    saved?.blocks ?? layOut(at, start),
    (pieces) => meets(pieces, goal),
  )
  const [hint, setHint] = useState<{ hint: Hint | null; blocks: Block[] } | null>(null)
  const [idle, setIdle] = useState<Block[] | null>(null)
  const [tray, setTray] = useState<HTMLElement | null>(null)

  const last = at === steps.length - 1
  const doing = phase === 'doing'
  const spent = limit !== undefined && doing && moves.length >= limit

  function layOut(index: number, pieces: Piece[]) {
    return steps[index].build ? toTray(pieces) : toBoard(pieces)
  }

  function begin(index: number, pieces: Piece[]) {
    setAt(index)
    setStart(pieces)
    setPhase('doing')
    reset(layOut(index, pieces))
  }

  function complete() {
    setPhase('done')
    if (!last) return playGood()
    playWin()
    onLearned()
  }

  function handleSlide(id: string, to: Point, pushed: Piece[]) {
    const total = slide(id, to, pushed)
    if (total !== null && total <= (limit ?? Infinity)) complete()
  }

  function placeBlock(piece: Piece, spot: Point | null) {
    const next = blocks.map((b) => (b.id === piece.id ? { ...piece, ...spot, placed: spot !== null } : b))
    setBlocks(next)
    if (matchesPattern(next.filter((b) => b.placed), start)) complete()
  }

  function rotate(id: string) {
    const turned = turn(blocks, id)
    if (!turned) return
    playSnap()
    placeBlock(turned.piece, turned.spot)
  }

  async function askHint() {
    setHint({ hint: await findHint(blocks, goal), blocks })
  }

  // Sair no meio não perde nada; com o passo cumprido, a volta já é no seguinte.
  useEffect(() => {
    if (phase !== 'done') {
      // Com limite, a contagem recomeça do zero, então as peças também.
      saveProgress(lesson, { step: at, start, ...(limit === undefined && { blocks }) })
    } else if (last) saveProgress(lesson, null)
    else saveProgress(lesson, { step: at + 1, start: steps[at + 1].pieces ?? blocks })
  }, [lesson, steps, at, start, phase, last, limit, blocks])

  const fresh = moves.length === 0
  const shown = show && fresh ? blocks.find((b) => b.id === show.id) : undefined
  useEffect(() => {
    if (!guided || !doing || shown) return
    let live = true
    void findHint(blocks, goal).then((next) => live && setHint({ hint: next, blocks }))
    return () => {
      live = false
    }
  }, [guided, doing, shown, blocks, goal])

  useEffect(() => {
    const timer = setTimeout(() => setIdle(blocks), IDLE)
    return () => clearTimeout(timer)
  }, [blocks])

  useEffect(() => {
    if (spent) playLoss()
  }, [spent])

  const known = hint?.blocks === blocks ? hint : null
  const activeHint = !doing || spent ? null : shown ? { from: shown, to: show!.to, remaining: 1 } : (known?.hint ?? null)
  const lost = doing && known?.hint === null
  const stuck = spent || lost

  const say =
    phase === 'done'
      ? step.done
      : spent
        ? `Já foram ${limit} movimentos. Vamos recomeçar? Procure um caminho mais curto.`
        : lost
          ? 'Daqui eu não enxergo o caminho. Vamos recomeçar este passo?'
          : step.say

  return (
    <Layout
      title={
        <>
          Aula {number}
          <span className="ml-2 hidden font-medium opacity-75 min-[400px]:inline">{lesson.name}</span>
        </>
      }
      nav={nav}
      top={
        <Tutor
          theme={theme}
          say={say}
          mood={phase === 'done' ? 'happy' : stuck ? 'sad' : 'talk'}
          picture={build && doing && <Pattern pattern={start} blocks={blocks} />}
        />
      }
      board={{
        blocks,
        mode: !doing || spent ? 'locked' : build ? 'setup' : 'play',
        theme,
        tray,
        hint: activeHint,
        hand: true,
        targets: doing && !build ? targetsOf(goal, start, blocks, activeHint) : [],
        onPlace: placeBlock,
        onRotate: rotate,
        onSlide: handleSlide,
      }}
      overlay={phase === 'done' && (last ? <Diploma number={number} /> : <Burst />)}
    >
      <Progress total={steps.length} current={at} done={phase === 'done'} onRestart={() => begin(0, steps[0].pieces!)} />
      {build && doing ? (
        <div ref={setTray} className="w-full" style={{ aspectRatio: `${TRAY_COLS} / ${TRAY_ROWS}` }} />
      ) : (
        <p className="text-center text-sm font-medium lg:text-left lg:text-base">
          {phase === 'done'
            ? last
              ? `Aula ${number} concluída!`
              : 'Passo concluído!'
            : limit
              ? `Movimentos: ${moves.length} de ${limit}`
              : moves.length > 0
                ? `Movimentos: ${moves.length}`
                : 'Siga o que o professor pediu.'}
        </p>
      )}
      <div className="flex gap-2 *:flex-auto max-lg:*:px-1 lg:mt-auto">
        {phase === 'done' && last && (
          <>
            <button type="button" className="action" onClick={onPractice}>
              Jogar no {levelName(lesson.difficulty).toLowerCase()}
            </button>
            <MainButton onClick={onNext}>{number < LESSONS.length ? 'Próxima aula' : 'Ver aulas'}</MainButton>
          </>
        )}
        {phase === 'done' && !last && (
          <>
            <button type="button" className="action" onClick={() => begin(at, start)}>
              Repetir
            </button>
            <MainButton onClick={() => begin(at + 1, steps[at + 1].pieces ?? blocks)}>Continuar</MainButton>
          </>
        )}
        {doing && (
          <>
            {!build && !guided && !stuck && (
              <MainButton calm={idle !== blocks} onClick={askHint}>
                Me mostre
              </MainButton>
            )}
            {!build && (
              <button type="button" className="action" disabled={fresh} onClick={undo}>
                Desfazer
              </button>
            )}
            {stuck ? (
              <MainButton onClick={() => begin(at, start)}>Recomeçar</MainButton>
            ) : (
              <button type="button" className="action" onClick={() => begin(at, start)}>
                Recomeçar
              </button>
            )}
          </>
        )}
      </div>
    </Layout>
  )
}

/** Botão do próximo passo; balança para chamar, a menos que esteja `calm`. */
function MainButton({ calm, onClick, children }: { calm?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <motion.button
      type="button"
      className="action action-primary"
      animate={calm ? { rotate: 0, scale: 1 } : WIGGLE}
      transition={calm ? { duration: 0.2 } : WIGGLE_TIMING}
      onClick={onClick}
    >
      {children}
    </motion.button>
  )
}

interface ProgressProps {
  total: number
  current: number
  done: boolean
  onRestart: () => void
}

/** Uma casinha por passo, que se enche ao ser cumprido. */
function Progress({ total, current, done, onRestart }: ProgressProps) {
  const filled = current + (done ? 1 : 0)
  return (
    <div className="flex items-center gap-2">
      <div className="flex flex-1 items-center gap-1.5" role="img" aria-label={`Passo ${current + 1} de ${total}`}>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className="h-3 flex-1 overflow-hidden rounded-full bg-current/15 lg:h-4">
            <motion.span
              className="block size-full origin-left rounded-full bg-[#27a644]"
              initial={false}
              animate={{ scaleX: i < filled ? 1 : 0 }}
              transition={{ type: 'spring', stiffness: 200, damping: 24 }}
            />
          </span>
        ))}
      </div>
      {current > 0 && (
        <button
          type="button"
          className="text-xs font-semibold underline underline-offset-2 lg:text-sm"
          onClick={() => window.confirm('Voltar ao primeiro passo desta aula?') && onRestart()}
        >
          Do início
        </button>
      )}
    </div>
  )
}

const RAYS = Array.from({ length: 12 }, (_, i) => (i / 12) * 2 * Math.PI)

/** Estrelas que saltam do centro do tabuleiro ao cumprir um passo. */
function Burst() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-40 grid place-items-center">
      {RAYS.map((angle, i) => (
        <motion.span
          key={angle}
          className="col-start-1 row-start-1 size-5 text-[#ffd23f] drop-shadow-[0_1px_1px_#0008] lg:size-7"
          initial={{ x: 0, y: 0, scale: 0 }}
          animate={{
            x: `calc(var(--cell) * ${Math.cos(angle) * (i % 2 ? 1.9 : 1.3)})`,
            y: `calc(var(--cell) * ${Math.sin(angle) * (i % 2 ? 2.4 : 1.6)})`,
            scale: [0, 1.3, 0],
            rotate: 200,
          }}
          transition={{ duration: 0.95, ease: 'easeOut' }}
        >
          <Icon spec="star" />
        </motion.span>
      ))}
    </div>
  )
}

/** Cobre o tabuleiro no fim da aula. */
function Diploma({ number }: { number: number }) {
  return (
    <motion.div
      data-testid="diploma"
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 20, delay: 0.35 }}
      className="absolute inset-0 z-40 grid place-items-center overflow-hidden rounded-[calc(var(--cell)*0.22)] bg-[#12803c]/95 p-3 text-center font-lcd text-[#ffe45c]"
    >
      <Confetti />
      <div className="relative">
        <motion.div
          className="mx-auto size-[calc(var(--cell)*1.6)]"
          animate={{ y: [0, -12, 0], rotate: [0, 10, -10, 0] }}
          transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 0.6 }}
        >
          <Icon spec="star" />
        </motion.div>
        <div className="mt-3 text-[length:calc(var(--cell)*0.62)] leading-none">Aula {number}</div>
        <div className="mt-1 text-[length:calc(var(--cell)*0.42)] leading-none text-white">completa!</div>
      </div>
    </motion.div>
  )
}
