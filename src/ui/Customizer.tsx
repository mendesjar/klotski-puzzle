import { useEffect, useRef, useState } from 'react'
import type { Kind } from '../game/board'
import type { Settings } from '../settings'
import { THEMES, type PieceStyle, type Theme } from '../theme'
import { Icon } from './Icon'
import { PIXEL_ICONS } from './pixelIcons'

const KINDS: [Kind, string][] = [
  ['small', 'Pequena'],
  ['domino', 'Dupla'],
  ['hero', 'Principal'],
]
const SURFACES = [
  ['shell', 'Console'],
  ['well', 'Fundo do tabuleiro'],
  ['page', 'Página'],
] as const

const lastCharacter = (text: string) =>
  [...new Intl.Segmenter().segment(text.trim())].at(-1)?.segment ?? ''

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center justify-between gap-3">
      {label}
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-14 rounded-lg bg-transparent"
      />
    </label>
  )
}

function ThemeCard({ theme, active, onPick }: { theme: Theme; active: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={active}
      className={`rounded-xl p-1.5 text-left text-sm font-semibold ${active ? 'ring-3 ring-(--shell-ink)' : ''}`}
    >
      <span className="mb-1.5 flex justify-center gap-1 rounded-lg p-3" style={{ background: theme.page }}>
        {KINDS.map(([kind]) => {
          const { color, ink, icon } = theme.pieces[kind]
          return (
            <span key={kind} className="size-6 rounded-md p-1" style={{ background: color, color: ink }}>
              <Icon spec={icon} />
            </span>
          )
        })}
      </span>
      <span className="px-1">{theme.name}</span>
    </button>
  )
}

interface Props {
  open: boolean
  settings: Settings
  onChange: (patch: Partial<Settings>) => void
  onClose: () => void
}

export function Customizer({ open, settings, onChange, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [kind, setKind] = useState<Kind>('small')
  const { theme, custom } = settings
  const piece = theme.pieces[kind]

  useEffect(() => {
    if (open) dialog.current?.showModal()
    else dialog.current?.close()
  }, [open])

  function edit(patch: Partial<Theme>) {
    const next = { ...theme, ...patch, id: 'custom', name: 'Meu tema' }
    onChange({ theme: next, custom: next })
  }
  const editPiece = (patch: Partial<PieceStyle>) =>
    edit({ pieces: { ...theme.pieces, [kind]: { ...piece, ...patch } } })

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="customizer-title"
      className="mt-auto mb-0 max-h-[62dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-(--shell) text-(--shell-ink) shadow-2xl backdrop:bg-transparent lg:my-0 lg:mr-0 lg:ml-auto lg:h-dvh lg:max-h-none lg:w-96 lg:rounded-none"
    >
      <div className="space-y-6 p-5">
        <header className="flex items-center justify-between">
          <h2 id="customizer-title" className="text-xl font-bold">
            Personalizar
          </h2>
          <button type="button" className="action" onClick={onClose}>
            Fechar
          </button>
        </header>

        <section>
          <h3 className="mb-2 font-semibold">Temas</h3>
          <div className="grid grid-cols-3 gap-1">
            {[...THEMES, ...(custom ? [custom] : [])].map((t) => (
              <ThemeCard key={t.id} theme={t} active={t.id === theme.id} onPick={() => onChange({ theme: t })} />
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2 font-semibold">Peças</h3>
          <div className="mb-3 grid grid-cols-3 gap-2">
            {KINDS.map(([k, name]) => (
              <button
                key={k}
                type="button"
                aria-pressed={k === kind}
                onClick={() => setKind(k)}
                className={`action px-2! ${k === kind ? 'action-primary' : ''}`}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="space-y-2">
            <ColorField label="Cor da peça" value={piece.color} onChange={(color) => editPiece({ color })} />
            <ColorField label="Cor do ícone" value={piece.ink} onChange={(ink) => editPiece({ ink })} />
            {kind === 'domino' && (
              <label className="flex items-center justify-between gap-3">
                Texto (vazio usa o ícone)
                <input
                  value={theme.label}
                  maxLength={12}
                  onChange={(e) => edit({ label: e.target.value })}
                  className="w-32 rounded-lg border border-current/30 px-3 py-1.5"
                />
              </label>
            )}
            <div className="grid grid-cols-7 gap-1.5 pt-1">
              {Object.entries(PIXEL_ICONS).map(([id, { name }]) => (
                <button
                  key={id}
                  type="button"
                  title={name}
                  aria-label={name}
                  aria-pressed={piece.icon === id}
                  onClick={() => editPiece({ icon: id })}
                  className={`aspect-square rounded-lg p-2.5 ${
                    piece.icon === id ? 'bg-(--shell-ink) text-(--shell)' : 'bg-(--shell-ink)/10'
                  }`}
                >
                  <Icon spec={id} />
                </button>
              ))}
              <input
                aria-label="Emoji ou letra como ícone"
                title="Emoji ou letra como ícone"
                placeholder="Aa"
                value={PIXEL_ICONS[piece.icon] ? '' : piece.icon}
                onChange={(e) => editPiece({ icon: lastCharacter(e.target.value) || 'ring' })}
                className="aspect-square w-full rounded-lg border border-current/30 text-center"
              />
            </div>
            <p className="text-sm opacity-75">No último campo, digite uma letra ou cole um emoji.</p>
          </div>
        </section>

        <section>
          <h3 className="mb-2 font-semibold">Cenário</h3>
          <div className="space-y-2">
            {SURFACES.map(([key, label]) => (
              <ColorField key={key} label={label} value={theme[key]} onChange={(v) => edit({ [key]: v })} />
            ))}
          </div>
        </section>
      </div>
    </dialog>
  )
}
