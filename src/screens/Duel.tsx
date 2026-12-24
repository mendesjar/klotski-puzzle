import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CODE_LENGTH, MAX_NAME, type RoomView, type RoundResult, type RunResult } from '../duel/room'
import { useBump, type BumpState } from '../duel/useBump'
import { lastRoom, useDuel } from '../duel/useDuel'
import type { Piece, Point } from '../game/board'
import { challengeOf, difficultyIn, modeOf, type Mode } from '../game/challenge'
import { toBoard, usePlay } from '../game/usePlay'
import type { Settings } from '../settings'
import { playDraw, playLoss, playWin } from '../sound'
import type { Theme } from '../theme'
import { BumpStage } from '../ui/BumpStage'
import { RunScreen } from '../ui/Device'
import { DifficultySelect } from '../ui/DifficultySelect'
import { countMoves, MODES, preciseTime } from '../ui/format'
import { Layout, type Nav } from '../ui/Layout'
import { EmoteBar, EmoteStage } from '../ui/Emotes'
import { LevelPicker } from '../ui/LevelPicker'
import { ModeButton } from '../ui/ModeButton'
import { ResultBanner, type Outcome } from '../ui/ResultBanner'
import { useClock } from '../ui/useClock'
import { useOnline } from '../ui/useOnline'

type DuelApi = ReturnType<typeof useDuel>

interface Props {
  settings: Settings
  updateSettings: (patch: Partial<Settings>) => void
  nav: Nav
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
  // Uma nova chave zera o tabuleiro a cada fase. Começar não pode trocá-la: há uma peça na mão.
  const shown = duel.pieces !== null
  return <Match key={`${room.code}-${room.round}-${room.level}-${shown}`} duel={duel} room={room} theme={settings.theme} nav={nav} />
}

function Lobby({ duel, settings, updateSettings, nav, initialCode }: Props & { duel: DuelApi }) {
  const [code, setCode] = useState(initialCode ?? '')
  const [previous] = useState(lastRoom)
  const { name, mode, difficulty } = settings
  const challenge = challengeOf(mode, difficulty)
  const online = useOnline()
  const blocked = !name.trim() || !online
  const bump = useBump()

  return (
    <Layout
      nav={
        <div className="flex items-center">
          {!bump.state && <ModeButton mode={mode} onChange={(next) => updateSettings({ mode: next })} />}
          {nav()}
        </div>
      }
      title="Duelo"
      overlay={bump.state && <BumpStage state={bump.state} />}
      screen={
        <span className="m-auto text-center leading-tight">{bump.state ? bumpScreen(bump.state) : `Duelo de ${MODES[mode].toLowerCase()}`}</span>
      }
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
      {bump.state ? (
        <Bump
          state={bump.state}
          onHit={bump.hit}
          onRetry={() => bump.start(challenge)}
          onEnter={() => duel.meet(bump.state!.match!, name)}
          onCancel={bump.stop}
        />
      ) : (
      <>
      <div>
        <h2 className="hidden text-2xl font-bold lg:block">Duelo</h2>
        <p className="text-sm lg:mt-1 lg:text-base" aria-live="polite">
          {online ? (
            'Os dois resolvem a mesma fase, cada um na sua hora. Vence o menor tempo.'
          ) : (
            <strong>Sem internet. O duelo precisa de conexão; o solo funciona.</strong>
          )}
        </p>
      </div>
      <label className="flex items-center gap-3 font-semibold">
        Seu nome
        <input
          value={name}
          maxLength={MAX_NAME}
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
          maxLength={CODE_LENGTH}
          autoCapitalize="characters"
          autoComplete="off"
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          className="field min-w-0 flex-1"
        />
        <button className={`action flex-1 ${code ? 'action-primary' : ''}`} disabled={blocked || code.length !== CODE_LENGTH}>
          Entrar na sala
        </button>
      </form>
      <div className="flex gap-2 *:min-w-0 *:flex-auto">
        <DifficultySelect value={difficulty} onChange={(d) => updateSettings({ difficulty: d })} />
        <button
          type="button"
          className={`action ${code ? '' : 'action-primary'}`}
          disabled={blocked}
          onClick={() => duel.create(name, challenge)}
        >
          Criar sala
        </button>
        <button
          type="button"
          className="action"
          title="Entrar juntos encostando os aparelhos"
          disabled={blocked}
          onClick={() => bump.start(challenge)}
        >
          Encostar
        </button>
      </div>
      {previous && previous !== code && (
        <button type="button" className="action" onClick={() => duel.resume(previous)}>
          Voltar à sala {previous}
        </button>
      )}
      <Notice text={online ? duel.error : null} />
      </>
      )}
    </Layout>
  )
}

function bumpScreen({ count, waiting, match }: BumpState) {
  if (match) return 'Achei!'
  if (count === null) return 'Ligando…'
  if (waiting) return 'Toc!'
  return count > 1 ? 'Encostem!' : 'À procura'
}

function bumpHelp({ count, trouble, sensor, waiting, miss }: BumpState) {
  if (count === null)
    return trouble ? 'A conexão está ocupada. Tentando de novo; se demorar, use o código da sala.' : 'Conectando…'
  if (waiting) return 'Batida sentida. Procurando o outro aparelho…'
  if (count < 2) return 'Abra esta mesma tela no outro aparelho.'
  if (miss === 'alone') return 'Só um aparelho sentiu. Tentem de novo, um pouco mais forte.'
  if (miss === 'crowd') return 'Mais gente bateu ao mesmo tempo. Tentem de novo.'
  return sensor
    ? 'Tem alguém procurando! Encostem os aparelhos com uma batidinha.'
    : 'Tem alguém procurando! Aperte o botão no instante em que o outro bater ou apertar.'
}

interface BumpProps {
  state: BumpState
  onHit: () => void
  onRetry: () => void
  onEnter: () => void
  onCancel: () => void
}

/** Painel de quem está juntando os aparelhos. */
function Bump({ state, onHit, onRetry, onEnter, onCancel }: BumpProps) {
  if (state.match)
    return (
      <>
        <p className="text-sm lg:text-base" aria-live="polite">
          <strong>O desenho e a cor são iguais nos dois aparelhos?</strong> Então é a mesma sala.
        </p>
        <div className="flex gap-2 *:flex-1">
          <button type="button" className="action" onClick={onRetry}>
            Não, tentar de novo
          </button>
          <button type="button" className="action action-primary" onClick={onEnter}>
            Sim, entrar
          </button>
        </div>
      </>
    )
  return (
    <>
      <p className="min-h-10 text-sm lg:text-base" aria-live="polite">
        {bumpHelp(state)}
      </p>
      <button
        type="button"
        className={`action py-3! ${state.sensor ? '' : 'action-primary'}`}
        disabled={!state.count || state.count < 2 || state.waiting}
        onClick={onHit}
      >
        {state.sensor ? 'Não sentiu? Toquem juntos aqui' : 'Tocar juntos'}
      </button>
      <button type="button" className="action" onClick={onCancel}>
        Cancelar
      </button>
    </>
  )
}

function Match({ duel, room, theme, nav }: { duel: DuelApi; room: RoomView; theme: Theme; nav: Nav }) {
  const { blocks, moves, reset, slide, undo } = usePlay(duel.pieces ? toBoard(duel.pieces) : [])
  const { status } = room.players[room.you]!
  const nextMode = modeOf(room.nextLevel)
  const nextDifficulty = difficultyIn(room.nextLevel)
  const opponent = room.players[1 - room.you]
  const playing = status === 'playing' && !room.finished && duel.pieces !== null
  const seconds = useClock(room.startedAt, playing)
  const result = room.finished ? room.results.at(-1)! : null
  const outcome: Outcome | null =
    result && (result.winner === null ? 'draw' : result.winner === room.you ? 'win' : 'loss')
  const headline = result && headlineOf(result, room.you, opponent!.name)

  // O som acompanha o resultado quando ele sai, não ao reabrir a página.
  const announced = useRef(outcome)
  useEffect(() => {
    if (outcome && outcome !== announced.current)
      ({ win: playWin, loss: playLoss, draw: playDraw })[outcome]()
    announced.current = outcome
  }, [outcome])

  const next = room.rivalLeft ? undefined : duel.next
  // Quem criou a sala pode jogar antes de alguém entrar; depois disso, só com o outro presente.
  const waiting = room.rivalLeft || (!duel.connected && (opponent !== null || room.you === 1))
  const ready = status === 'idle' && !room.finished && !waiting && duel.pieces !== null
  const restart = () => reset(toBoard(duel.pieces!))

  function handleSlide(id: string, to: Point, pushed: Piece[]) {
    const total = slide(id, to, pushed)
    if (total === null) return
    duel.finish(total)
    if (opponent?.status !== 'done') playWin()
  }

  function giveUp() {
    if (window.confirm('Desistir desta rodada? Ela conta como derrota.')) duel.giveUp()
  }

  function leave() {
    const question = playing
      ? 'Sair da sala? A rodada conta como derrota e o duelo termina para os dois.'
      : 'Sair da sala? O duelo termina para os dois.'
    if (!opponent || room.rivalLeft || window.confirm(question)) duel.leave()
  }

  let screen: ReactNode
  if (playing) screen = <RunScreen moves={moves.length} seconds={seconds} />
  else {
    const [title, detail] =
      outcome
        ? [{ win: 'Vitória!', loss: 'Derrota', draw: 'Empate' }[outcome], next ? 'Aperte ○' : 'Fim']
        : status === 'idle'
          ? [`Rodada ${room.round}`, waiting ? 'Aguarde' : ready ? 'Arraste' : 'Sorteando…']
          : status === 'playing'
            ? ['Voltando', 'Aguarde']
            : [room.yourRun?.ms === null ? 'Desistiu' : 'Terminou!', 'Aguarde']
    screen = (
      <div className="m-auto space-y-3 text-center">
        <div className="text-lg leading-none text-[#7dff8a]">{title}</div>
        <div>{detail}</div>
      </div>
    )
  }

  return (
    <Layout
      nav={nav({ label: 'Sair', hint: 'Sair da sala', run: leave })}
      overlay={outcome && <ResultBanner outcome={outcome} detail={headline!} />}
      stage={<EmoteStage emotes={duel.emotes} rival={opponent?.name ?? ''} />}
      rail={<EmoteBar disabled={!duel.connected} onSend={duel.sendEmote} />}
      title={`Sala ${room.code}`}
      screen={screen}
      pad={{
        up: { label: 'Sem dicas no duelo' },
        down: { label: 'Desfazer', run: playing && moves.length ? undo : undefined },
        cancel: { label: 'Voltar as peças ao início', run: playing ? restart : undefined },
        confirm: room.finished
          ? { label: 'Próxima rodada', run: next }
          : { label: 'Próxima rodada' },
      }}
      board={{
        blocks,
        mode: playing || ready ? 'play' : 'locked',
        theme,
        tray: null,
        hint: null,
        onPlace: ignore,
        onRotate: ignore,
        onDrag: ready ? duel.start : undefined,
        onSlide: handleSlide,
      }}
    >
      <Scoreboard room={room} connected={duel.connected} />

      {!room.rivalLeft && (
        <div className="flex items-center gap-2 text-sm lg:text-base">
          <select
            aria-label={room.finished ? 'Próximo modo' : 'Modo'}
            className="action px-1!"
            value={nextMode}
            disabled={!room.canPick}
            onChange={(e) => duel.pickLevel(challengeOf(e.target.value as Mode, nextDifficulty))}
          >
            {Object.entries(MODES).map(([value, label]) => (
              <option key={value} value={value} className="bg-white text-black">
                {label}
              </option>
            ))}
          </select>
          <LevelPicker
            className="grid flex-1"
            value={nextDifficulty}
            disabled={!room.canPick}
            onChange={(level) => duel.pickLevel(challengeOf(nextMode, level))}
          />
        </div>
      )}

      {room.rivalLeft && (
        <>
          <p className="text-sm lg:text-base" aria-live="polite">
            <strong>{opponent!.name} saiu da sala.</strong>{' '}
            {finalScore(room.players[room.you]!.score, opponent!.score, opponent!.name)}
          </p>
          <button type="button" className="action action-primary" onClick={duel.leave}>
            Voltar ao início
          </button>
        </>
      )}

      {status === 'idle' && !room.finished && !room.rivalLeft && (
        <>
          <p className="text-sm lg:text-base" aria-live="polite">
            <strong>Rodada {room.round}.</strong>{' '}
            {waiting
              ? `${opponent?.name ?? 'Seu adversário'} não está na sala. Espere voltar para começar.`
              : 'Arraste uma peça para começar. O relógio dispara nessa hora.'}
          </p>
          {!opponent && room.you === 0 && <Invite code={room.code} />}
        </>
      )}

      {playing && (
        <>
          <p className="text-sm lg:text-base">
            {modeOf(room.level) === 'numbers'
              ? 'Ponha os números de 1 a 15 em ordem.'
              : 'Leve a peça principal até a área tracejada.'}
            <span className="hidden lg:inline"> Reiniciar volta as peças, mas o relógio continua.</span>
          </p>
          <div className="flex gap-2 *:flex-auto lg:mt-auto">
            <button type="button" className="action" disabled={!moves.length} onClick={undo}>
              Desfazer
            </button>
            <button type="button" className="action" onClick={restart}>
              Reiniciar
            </button>
            <button type="button" className="action" onClick={giveUp}>
              Desistir
            </button>
          </div>
        </>
      )}

      {room.yourRun && !room.finished && !room.rivalLeft && (
        <>
          <p className="text-sm lg:text-base">
            {describeRun(room.yourRun)}{' '}
            {room.yourRun.ms === null
              ? 'A vitória fica com quem entrar na sala.'
              : `O vencedor sai quando ${opponent?.name ?? 'seu adversário'} terminar e os dois estiverem com a sala aberta.`}
          </p>
          {!opponent && room.you === 0 && <Invite code={room.code} />}
        </>
      )}

      {room.finished && next && (
        <button type="button" className="action action-primary" onClick={next}>
          Próxima rodada
        </button>
      )}

      {!playing && room.results.length > 0 && <Rounds room={room} />}
    </Layout>
  )
}

function headlineOf({ winner, runs }: RoundResult, you: number, rival: string) {
  if (winner === null) return runs[0]?.ms === null ? 'Os dois desistiram' : 'Tempos iguais'
  const loser = runs[1 - winner]
  const how = loser?.late ? 'venceu por tempo' : 'venceu a rodada'
  if (winner !== you) return `${rival} ${how}`
  return loser?.ms === null && !loser.late ? `${rival} desistiu` : `Você ${how}`
}

function finalScore(yours: number, theirs: number, rival: string) {
  if (yours === theirs) return `O duelo terminou empatado em ${yours} a ${theirs}.`
  return yours > theirs
    ? `Você venceu o duelo por ${yours} a ${theirs}.`
    : `${rival} venceu o duelo por ${theirs} a ${yours}.`
}

const describeRun = ({ ms, moves }: RunResult) =>
  ms === null ? 'Você desistiu.' : `Você fez ${preciseTime(ms)} em ${countMoves(moves)}.`

const STATUS = { idle: 'Vai jogar', playing: 'Jogando', done: 'Terminou' }

function Scoreboard({ room, connected }: { room: RoomView; connected: boolean }) {
  return (
    <section aria-label="Placar" className="grid grid-cols-2 gap-2">
      {room.players.map((player, seat) => (
        <div
          key={seat}
          data-testid={`score-${seat}`}
          className="flex items-center justify-between gap-2 rounded-2xl bg-(--shell-ink)/8 px-3 py-1.5 lg:py-3"
        >
          <div className="min-w-0">
            <div className="truncate font-bold">{player?.name ?? 'Adversário'}</div>
            <div className="truncate text-xs opacity-75 lg:text-sm">
              {seat === room.you && 'Você · '}
              {player ? STATUS[room.finished ? 'done' : player.status] : seat === 0 ? 'Ausente' : 'Ainda não entrou'}
              {player && seat !== room.you && !connected && ' · Ausente'}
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
    <div className="max-h-12 max-lg:[@media(height<=650px)]:max-h-6 overflow-y-auto text-sm lg:max-h-48 lg:text-base" tabIndex={0} aria-label="Rodadas anteriores">
      <table className="w-full table-fixed tabular-nums">
        <thead className="sr-only">
          <tr>
            <th>Rodada</th>
            {room.players.map((p, seat) => (
              <th key={seat}>{p?.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {room.results.toReversed().map(({ round, winner, runs }) => (
            <tr key={round}>
              <td className="py-0.5 opacity-75">Rodada {round}</td>
              {runs.map((run, seat) => (
                <td key={seat} className={`text-right whitespace-nowrap ${winner === seat ? 'font-bold' : 'opacity-75'}`}>
                  {!run ? 'Não terminou' : run.late ? 'Estourou' : run.ms === null ? 'Desistiu' : preciseTime(run.ms)}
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

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}?sala=${code}`)
      setCopied(true)
    } catch {
      // Sem acesso à área de transferência: o código na tela basta para entrar.
    }
  }

  return (
    <div className="flex items-center gap-2">
      <p className="flex-1 pl-1">
        Código{' '}
        <strong data-testid="room-code" className="ml-1 text-xl tracking-widest select-all">
          {code}
        </strong>
      </p>
      <button type="button" className="action" onClick={copy}>
        {copied ? 'Link copiado' : 'Copiar link'}
      </button>
    </div>
  )
}

function Notice({ text }: { text: string | null }) {
  return text ? (
    <p role="alert" className="rounded-xl bg-[#b3261e] px-3 py-2 text-sm font-semibold text-white">
      {text}
    </p>
  ) : null
}
