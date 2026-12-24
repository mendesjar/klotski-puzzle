import { useState, type ReactNode } from 'react'
import type { PlayerView, RoomView, RunResult } from '../duel/types'
import { lastRoom, useDuel } from '../duel/useDuel'
import type { Point } from '../game/board'
import { toBoard, usePlay } from '../game/usePlay'
import type { Settings } from '../settings'
import { playWin } from '../sound'
import type { Theme } from '../theme'
import { RunScreen } from '../ui/Device'
import { DifficultySelect } from '../ui/DifficultySelect'
import { countMoves, preciseTime } from '../ui/format'
import { Layout } from '../ui/Layout'
import { useClock } from '../ui/useClock'

type DuelApi = ReturnType<typeof useDuel>

interface Props {
  settings: Settings
  updateSettings: (patch: Partial<Settings>) => void
  nav: ReactNode
  /** Código vindo do link de convite. */
  initialCode: string | null
}

const ignore = () => {}

export function Duel({ settings, updateSettings, nav, initialCode }: Props) {
  const duel = useDuel(initialCode)
  const { room } = duel
  if (!room)
    return (
      <Lobby duel={duel} settings={settings} updateSettings={updateSettings} nav={nav} initialCode={initialCode} />
    )
  // Uma nova chave zera tabuleiro e relógio ao começar e a cada rodada.
  const started = room.players[room.you].status !== 'idle'
  return <Match key={`${room.code}-${room.round}-${started}`} duel={duel} room={room} theme={settings.theme} nav={nav} />
}

function Lobby({ duel, settings, updateSettings, nav, initialCode }: Props & { duel: DuelApi }) {
  const [code, setCode] = useState(initialCode ?? '')
  const [previous] = useState(lastRoom)
  const { name, difficulty } = settings
  const blocked = duel.busy || !name.trim()

  return (
    <Layout
      nav={nav}
      title="Duelo"
      screen={<span className="m-auto text-center leading-tight">{duel.seat ? 'Entrando…' : 'Duelo de dois'}</span>}
      pad={{
        up: { label: 'Sem função aqui' },
        down: { label: 'Sem função aqui' },
        cancel: { label: 'Sem função aqui' },
        confirm: { label: 'Sem função aqui' },
      }}
      board={{
        blocks: [],
        mode: 'locked',
        theme: settings.theme,
        tray: null,
        hint: null,
        onPlace: ignore,
        onRotate: ignore,
        onSlide: ignore,
      }}
    >
      <div>
        <h2 className="hidden text-2xl font-bold lg:block">Duelo</h2>
        <p className="text-sm lg:mt-1 lg:text-base">
          Os dois resolvem a mesma fase, cada um na sua hora. Vence o menor tempo.
        </p>
      </div>
      <label className="flex items-center gap-3 font-semibold">
        Seu nome
        <input
          value={name}
          maxLength={16}
          autoComplete="nickname"
          onChange={(e) => updateSettings({ name: e.target.value })}
          className="field min-w-0 flex-1"
        />
      </label>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          duel.join(code, name)
        }}
      >
        <input
          aria-label="Código da sala"
          placeholder="Código"
          value={code}
          maxLength={4}
          autoCapitalize="characters"
          autoComplete="off"
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          className="field min-w-0 flex-1"
        />
        <button className={`action flex-1 ${code ? 'action-primary' : ''}`} disabled={blocked || code.length !== 4}>
          Entrar na sala
        </button>
      </form>
      <div className="flex gap-2 *:flex-1">
        <DifficultySelect value={difficulty} onChange={(d) => updateSettings({ difficulty: d })} />
        <button
          type="button"
          className={`action ${code ? '' : 'action-primary'}`}
          disabled={blocked}
          onClick={() => duel.create(name, difficulty)}
        >
          Criar sala
        </button>
      </div>
      {previous && previous !== code && (
        <button type="button" className="action" onClick={() => duel.resume(previous)}>
          Voltar à sala {previous}
        </button>
      )}
      <Notice text={duel.error} />
    </Layout>
  )
}

function Match({ duel, room, theme, nav }: { duel: DuelApi; room: RoomView; theme: Theme; nav: ReactNode }) {
  const { blocks, moves, reset, slide, undo } = usePlay(room.stage ? toBoard(room.stage.pieces) : [])
  const [startedAt] = useState(() => Date.now() - (room.stage?.elapsed ?? 0))
  const [solved, setSolved] = useState(false)
  const [nextDifficulty, setNextDifficulty] = useState(room.difficulty)
  const status = room.players[room.you].status
  const playing = status === 'playing' && !solved
  const seconds = useClock(startedAt, playing)
  const opponent = room.players[1 - room.you] as PlayerView | undefined
  const winner = room.finished ? room.results.at(-1)!.winner : undefined

  const next = duel.busy ? undefined : () => duel.next(room.round, nextDifficulty)
  const start = duel.busy ? undefined : duel.start
  const restart = () => reset(toBoard(room.stage!.pieces))

  function handleSlide(id: string, to: Point) {
    const solution = slide(id, to)
    if (!solution) return
    setSolved(true)
    playWin()
    void duel.finish(room.round, solution)
  }

  function giveUp() {
    if (window.confirm('Desistir desta rodada? Ela conta como derrota.')) void duel.giveUp(room.round)
  }

  let screen: ReactNode
  if (playing) screen = <RunScreen moves={moves.length} seconds={seconds} />
  else {
    const [headline, detail] =
      status === 'idle'
        ? [`Rodada ${room.round}`, 'Aperte ○']
        : winner === undefined
          ? [room.yourRun?.ms === null ? 'Desistiu' : 'Terminou!', status === 'done' ? 'Aguarde' : 'Enviando…']
          : [winner === null ? 'Empate' : winner === room.you ? 'Vitória!' : 'Derrota', 'Aperte ○']
    screen = (
      <div className="m-auto space-y-3 text-center">
        <div className="text-lg leading-none text-[#7dff8a]">{headline}</div>
        <div>{detail}</div>
      </div>
    )
  }

  return (
    <Layout
      nav={nav}
      title={`Sala ${room.code}`}
      screen={screen}
      pad={{
        up: { label: 'Sem dicas no duelo' },
        down: { label: 'Desfazer', run: playing && moves.length ? undo : undefined },
        cancel: { label: 'Voltar as peças ao início', run: playing ? restart : undefined },
        confirm: room.finished
          ? { label: 'Próxima rodada', run: next }
          : { label: 'Começar', run: status === 'idle' ? start : undefined },
      }}
      board={{
        blocks,
        mode: playing ? 'play' : 'locked',
        theme,
        tray: null,
        hint: null,
        onPlace: ignore,
        onRotate: ignore,
        onSlide: handleSlide,
      }}
    >
      <Scoreboard room={room} />

      {status === 'idle' && (
        <>
          <p className="text-sm lg:text-base">
            <strong>Rodada {room.round}.</strong> A fase aparece quando você começar, e o relógio só para quando
            resolver.
          </p>
          {!opponent && <Invite code={room.code} />}
          <button type="button" className="action action-primary" disabled={!start} onClick={start}>
            Começar
          </button>
        </>
      )}

      {playing && (
        <>
          <p className="text-sm lg:text-base">
            Leve a peça principal até a área tracejada. Reiniciar volta as peças, mas o relógio continua.
          </p>
          <div className="flex gap-2 *:flex-auto lg:mt-auto">
            <button type="button" className="action" disabled={!moves.length} onClick={undo}>
              Desfazer
            </button>
            <button type="button" className="action" onClick={restart}>
              Reiniciar
            </button>
            <button type="button" className="action" disabled={duel.busy} onClick={giveUp}>
              Desistir
            </button>
          </div>
        </>
      )}

      {!playing && status !== 'idle' && !room.finished && (
        <>
          <p className="text-sm lg:text-base">
            {!room.yourRun
              ? 'Enviando seu tempo…'
              : `${describeRun(room.yourRun)} O vencedor sai quando ${opponent?.name ?? 'seu adversário'} terminar.`}
          </p>
          {!opponent && <Invite code={room.code} />}
        </>
      )}

      {room.finished && (
        <>
          <h2 className="text-lg font-bold lg:text-2xl">
            {winner == null
              ? 'Empate'
              : winner === room.you
                ? 'Você venceu a rodada'
                : `${room.players[winner].name} venceu a rodada`}
          </h2>
          <div className="flex gap-2 *:flex-1">
            <DifficultySelect value={nextDifficulty} onChange={setNextDifficulty} />
            <button type="button" className="action action-primary" disabled={!next} onClick={next}>
              Próxima rodada
            </button>
          </div>
        </>
      )}

      {!playing && room.results.length > 0 && <Rounds room={room} />}
      <Notice text={duel.error} />
    </Layout>
  )
}

const describeRun = ({ ms, moves }: RunResult) =>
  ms === null ? 'Você desistiu.' : `Você fez ${preciseTime(ms)} em ${countMoves(moves)}.`

const STATUS = { idle: 'Vai jogar', playing: 'Jogando', done: 'Terminou' }

function Scoreboard({ room }: { room: RoomView }) {
  const seats = [room.players[0], room.players[1] as PlayerView | undefined]
  return (
    <section aria-label="Placar" className="grid grid-cols-2 gap-2">
      {seats.map((player, seat) => (
        <div
          key={seat}
          data-testid={`score-${seat}`}
          className="flex items-center justify-between gap-2 rounded-2xl bg-(--shell-ink)/8 px-3 py-1.5 lg:py-3"
        >
          <div className="min-w-0">
            <div className="truncate font-bold">{player?.name ?? 'Vaga livre'}</div>
            <div className="truncate text-xs opacity-75 lg:text-sm">
              {seat === room.you && 'Você · '}
              {player ? STATUS[player.status] : 'Esperando'}
            </div>
          </div>
          <div className="text-3xl leading-none font-bold tabular-nums lg:text-5xl">{player?.score ?? 0}</div>
        </div>
      ))}
    </section>
  )
}

function Rounds({ room }: { room: RoomView }) {
  return (
    <div className="max-h-20 overflow-y-auto text-sm lg:max-h-48 lg:text-base" tabIndex={0} aria-label="Rodadas anteriores">
      <table className="w-full table-fixed tabular-nums">
        <thead className="sr-only">
          <tr>
            <th>Rodada</th>
            {room.players.map((p, seat) => (
              <th key={seat}>{p.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {room.results.toReversed().map(({ round, winner, runs }) => (
            <tr key={round}>
              <td className="py-0.5 opacity-75">Rodada {round}</td>
              {runs.map(({ ms }, seat) => (
                <td key={seat} className={`text-right ${winner === seat ? 'font-bold' : 'opacity-75'}`}>
                  {ms === null ? 'Desistiu' : preciseTime(ms)}
                  <span aria-label={winner === seat ? 'venceu' : undefined}>{winner === seat ? ' ★' : ' ☆'}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Invite({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)
  const link = `${location.origin}${location.pathname}?sala=${code}`

  async function copy(field: HTMLInputElement) {
    field.select()
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      // Sem acesso à área de transferência (ex.: http na rede local): o link fica selecionado.
    }
  }

  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        void copy(e.currentTarget.elements.namedItem('link') as HTMLInputElement)
      }}
    >
      <input name="link" readOnly aria-label="Link de convite" value={link} className="field min-w-0 flex-1" />
      <button className="action">{copied ? 'Copiado' : 'Copiar convite'}</button>
    </form>
  )
}

function Notice({ text }: { text: string | null }) {
  return text ? (
    <p role="alert" className="rounded-xl bg-[#b3261e] px-3 py-2 text-sm font-semibold text-white">
      {text}
    </p>
  ) : null
}
