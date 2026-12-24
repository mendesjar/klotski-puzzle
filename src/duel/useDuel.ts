import { useEffect, useRef, useState } from 'react'
import type { Piece } from '../game/board'
import type { Difficulty } from '../game/solver'
import { generateStage } from '../game/solverClient'
import { openLink } from './link'
import {
  createCode,
  deadlineOf,
  difficultyOf,
  endRun,
  expireRun,
  isCode,
  nextRound,
  parseSync,
  seedOf,
  startRun,
  syncOf,
  viewOf,
  type Role,
  type Room,
} from './room'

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
    return text ? (JSON.parse(text) as Room) : null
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

const generate = (code: string, round: number) =>
  generateStage(difficultyOf(code), seedOf(code, round))

export function useDuel(initialCode: string | null) {
  const [room, setRoom] = useState(() => savedRoom(initialCode))
  const [stage, setStage] = useState<{ key: string; pieces: Piece[] } | null>(null)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const latest = useRef(room)
  const link = useRef<ReturnType<typeof openLink> | null>(null)

  const code = room?.code
  const role = room?.role
  const stageKey = room && seedOf(room.code, room.round)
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
          setRoom((r) => (r?.code === code ? { ...r, rival: sync } : r))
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
  }, [code, role])

  // Só as próprias partidas interessam ao outro lado.
  const runs = room?.runs
  useEffect(() => link.current?.announce(), [runs])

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
    if (!code || !round || !started || stage?.key === stageKey) return
    let active = true
    void generate(code, round).then(
      ({ pieces }) => active && setStage({ key: seedOf(code, round), pieces }),
    )
    return () => {
      active = false
    }
  }, [code, round, started, stage, stageKey])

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
      rival: null,
    })

  function resume(savedCode: string) {
    const saved = savedRoom(savedCode)
    if (saved) open(saved)
  }

  /** O relógio só dispara com a fase pronta, para o sorteio não custar tempo. */
  async function start() {
    if (!room) return
    setBusy(true)
    const { pieces } = await generate(room.code, room.round)
    setStage({ key: seedOf(room.code, room.round), pieces })
    setRoom((r) => r && startRun(r, Date.now()))
    setBusy(false)
  }

  return {
    room: room && viewOf(room),
    pieces: started && stage?.key === stageKey ? stage!.pieces : null,
    connected,
    error,
    busy,
    resume,
    start,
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
