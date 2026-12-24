import { useCallback, useEffect, useRef, useState } from 'react'
import type { Piece } from '../game/board'
import type { Difficulty } from '../game/solver'
import { generateStage } from '../game/solverClient'
import { playEmote } from '../sound'
import { EMOTE_LIFETIME, parseEmote, type Emote, type EmoteId } from './emotes'
import { openLink } from './link'
import {
  createCode,
  deadlineOf,
  difficultyOf,
  endRun,
  expireRun,
  farewellOf,
  isCode,
  levelOf,
  mergeSync,
  nextRound,
  parseSync,
  pickLevel,
  seedOf,
  startRun,
  syncOf,
  viewOf,
  type Role,
  type Room,
} from './room'

/** Emojis simultâneos na tela; além disso, os mais antigos saem. */
const MAX_EMOTES = 4

const LAST_ROOM = 'klotski:room:last'
const roomKey = (code: string) => `klotski:room:${code}`

/* A sala fica no navegador para o jogador poder fechar a página e voltar depois. */
function storage<T>(access: (s: Storage) => T): T | null {
  try {
    return access(localStorage)
  } catch {
    return null
  }
}

function savedRoom(code: string | null): Room | null {
  const text = code && storage((s) => s.getItem(roomKey(code)))
  try {
    if (!text) return null
    const room = JSON.parse(text) as Room
    // Salas salvas antes da troca de nível só tinham o nível do código.
    const level = difficultyOf(room.code)
    return {
      ...room,
      pick: room.pick ?? { level, rev: 0 },
      runs: room.runs.map((run) => ({ ...run, level: run.level ?? level })),
      rival: room.rival && { ...room.rival, levels: room.rival.levels ?? [] },
    }
  } catch {
    return null
  }
}

export const lastRoom = () => {
  const code = storage((s) => s.getItem(LAST_ROOM))
  return savedRoom(code) && code
}

const showInUrl = (code: string | null) =>
  history.replaceState(null, '', code ? `?sala=${code}` : location.pathname)

const generate = (code: string, round: number, level: Difficulty) =>
  generateStage(level, seedOf(code, round))

const keyOf = (code: string, round: number, level: Difficulty) => `${seedOf(code, round)}-${level}`

export function useDuel(initialCode: string | null) {
  const [room, setRoom] = useState(() => savedRoom(initialCode))
  const [stage, setStage] = useState<{ key: string; pieces: Piece[] } | null>(null)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [emotes, setEmotes] = useState<Emote[]>([])
  const emoteCount = useRef(0)
  const latest = useRef(room)
  const link = useRef<ReturnType<typeof openLink> | null>(null)

  const showEmote = useCallback((id: EmoteId, mine: boolean) => {
    const key = emoteCount.current++
    setEmotes((all) => [...all, { key, id, mine }].slice(-MAX_EMOTES))
    setTimeout(() => setEmotes((all) => all.filter((e) => e.key !== key)), EMOTE_LIFETIME)
  }, [])

  const code = room?.code
  const role = room?.role
  const level = room && levelOf(room, room.round)
  const stageKey = room && level && keyOf(room.code, room.round, level)
  const started = room !== null && room.runs.length >= room.round

  useEffect(() => {
    latest.current = room
    if (!room) return
    storage((s) => {
      s.setItem(roomKey(room.code), JSON.stringify(room))
      s.setItem(LAST_ROOM, room.code)
    })
  }, [room])

  useEffect(() => {
    if (!code || !role) return
    const current = openLink(code, role, {
      outgoing: () => syncOf(latest.current!),
      receive(data) {
        const sync = parseSync(data)
        const rival = latest.current?.rival
        // O primeiro a entrar fica com a vaga; os demais são recusados.
        if (!sync || (rival && rival.id !== sync.id)) return false
        if (JSON.stringify(rival) !== JSON.stringify(sync))
          setRoom((r) => (r?.code === code ? mergeSync(r, sync) : r))
        const emote = parseEmote(data)
        if (emote) {
          showEmote(emote, false)
          playEmote(emote === 'poke')
        }
        return true
      },
      onStatus: setConnected,
      onFull() {
        storage((s) => s.removeItem(roomKey(code)))
        showInUrl(null)
        setRoom(null)
        setError('Esta sala já tem dois jogadores.')
      },
    })
    link.current = current
    return () => {
      link.current = null
      current.close()
      setConnected(false)
    }
  }, [code, role, showEmote])

  const runs = room?.runs
  const pick = room?.pick
  useEffect(() => link.current?.announce(), [runs, pick])

  // Com o tempo do adversário conhecido, a rodada acaba quando o relógio o ultrapassa.
  const deadline = room && deadlineOf(room)
  useEffect(() => {
    if (deadline === null) return
    const expire = () => setRoom((r) => r && expireRun(r, Date.now()))
    const timer = setTimeout(expire, Math.max(0, deadline - Date.now() + 1))
    return () => clearTimeout(timer)
  }, [deadline])

  // Ao voltar para uma partida em andamento, refaz a fase a partir da semente.
  const round = room?.round
  useEffect(() => {
    if (!code || !round || !level || !started || stage?.key === stageKey) return
    let active = true
    void generate(code, round, level).then(
      ({ pieces }) => active && setStage({ key: keyOf(code, round, level), pieces }),
    )
    return () => {
      active = false
    }
  }, [code, round, level, started, stage, stageKey])

  function open(next: Room) {
    showInUrl(next.code)
    setError(null)
    setRoom(next)
  }

  const enter = (newCode: string, newRole: Role, name: string) =>
    open({
      code: newCode,
      role: newRole,
      id: Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join(''),
      name: name.trim(),
      round: 1,
      runs: [],
      pick: { level: difficultyOf(newCode), rev: 0 },
      rival: null,
    })

  function resume(savedCode: string) {
    const saved = savedRoom(savedCode)
    if (saved) open(saved)
  }

  /** O relógio só dispara com a fase pronta, para o sorteio não custar tempo. */
  async function start() {
    if (!room || !level) return
    setBusy(true)
    const { pieces } = await generate(room.code, room.round, level)
    setStage({ key: keyOf(room.code, room.round, level), pieces })
    // Se o outro trocou o nível durante o sorteio, não começa: o jogador vê e aperta de novo.
    setRoom((r) => (r && levelOf(r, r.round) === level ? startRun(r, Date.now()) : r))
    setBusy(false)
  }

  function leave() {
    if (!room) return
    if (!room.rival?.left) link.current?.farewell(farewellOf(room, Date.now()))
    storage((s) => {
      s.removeItem(roomKey(room.code))
      s.removeItem(LAST_ROOM)
    })
    showInUrl(null)
    setError(null)
    setRoom(null)
  }

  return {
    room: room && viewOf(room),
    pieces: started && stage?.key === stageKey ? stage!.pieces : null,
    connected,
    emotes,
    error,
    busy,
    resume,
    start,
    leave,
    sendEmote(id: EmoteId) {
      link.current?.emote(id)
      showEmote(id, true)
    },
    pickLevel: (next: Difficulty) => setRoom((r) => r && pickLevel(r, next)),
    create: (name: string, difficulty: Difficulty) => enter(createCode(difficulty), 'host', name),
    join(newCode: string, name: string) {
      if (!isCode(newCode)) setError('Código inválido. Confira com quem criou a sala.')
      else if (savedRoom(newCode)) resume(newCode)
      else enter(newCode, 'guest', name)
    },
    finish: (moves: number) => setRoom((r) => r && endRun(r, Date.now(), moves)),
    giveUp: () => setRoom((r) => r && endRun(r, Date.now(), null)),
    next: () => setRoom((r) => r && nextRound(r)),
  }
}
