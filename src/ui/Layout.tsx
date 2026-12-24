import type { ComponentProps, ReactNode } from 'react'
import { Board } from './Board'
import { Pad } from './Device'
import { Icon } from './Icon'

/** Botões do cabeçalho; a tela pode trocar o primeiro por uma ação sua. */
export type Nav = (first?: { label: string; hint: string; run: () => void }) => ReactNode

interface Props {
  title: ReactNode
  nav: ReactNode
  /** Conteúdo do visor. */
  screen?: ReactNode
  pad?: ComponentProps<typeof Pad>
  /** Ocupa o lugar do visor e dos botões do console. */
  top?: ReactNode
  /** O ícone do console leva às aulas. */
  onLearn?: () => void
  board: ComponentProps<typeof Board>
  /** Aparece por cima do tabuleiro. */
  overlay?: ReactNode
  /** Animações por cima do visor. */
  stage?: ReactNode
  /** Coluna fixa à direita: ao lado do console no celular, na borda da tela no computador. */
  rail?: ReactNode
  /** Conteúdo do painel ao lado (ou abaixo, no celular). */
  children: ReactNode
}

/** Estrutura comum às telas: cabeçalho, console com o tabuleiro e painel. */
export function Layout({ title, nav, screen, pad, top, onLearn, board, overlay, stage, rail, children }: Props) {
  return (
    <div className={`${rail ? 'with-rail' : ''} flex min-h-dvh flex-col items-center gap-2 px-3 py-2 lg:justify-center lg:gap-6 lg:py-4`}>
      <header className="flex w-full max-w-md items-center justify-between whitespace-nowrap lg:max-w-4xl">
        <h1 className="text-lg font-bold lg:text-2xl">{title}</h1>
        {nav}
      </header>
      <main className="flex w-full flex-col items-center gap-2 lg:w-auto lg:flex-row lg:items-stretch lg:gap-8">
        <div className="flex w-full items-center justify-center gap-2 lg:contents">
        <div className="shell relative z-10 rounded-[1.75rem] p-2 lg:p-4">
          {stage}
          {top ? (
            <div className="mb-2 lg:mb-3">{top}</div>
          ) : (
            <div className="mb-2 flex h-28 items-center justify-between gap-2 px-2 lg:mb-3 lg:h-32">
              <div className={`w-16 text-center text-sm font-bold ${rail ? 'max-lg:hidden' : ''}`}>
                <div className="mx-auto mb-1 size-9">
                  <Icon spec={board.theme.pieces.hero.icon} />
                </div>
                Klotski
                {onLearn && (
                  <button
                    type="button"
                    title="Aprender a jogar"
                    className="mt-1 w-full rounded-lg bg-current/12 py-1.5 text-xs leading-none font-bold hover:bg-current/20"
                    onClick={onLearn}
                  >
                    Aulas
                  </button>
                )}
              </div>
              <div
                className="flex h-28 w-24 flex-col items-center justify-between gap-1.5 rounded-xl bg-[#17191a] p-2 font-lcd text-sm leading-none text-[#f3f5ea] shadow-[inset_0_0_0_2px_#000,0_1px_0_rgb(255_255_255/0.5)] lg:h-32 lg:w-28"
                aria-live="polite"
              >
                {screen}
              </div>
              {pad && <Pad {...pad} />}
            </div>
          )}
          <div className="relative mx-auto w-fit">
            <Board {...board} />
            {overlay}
          </div>
        </div>
          {rail && <div className="z-20 lg:fixed lg:top-1/2 lg:right-4 lg:-translate-y-1/2">{rail}</div>}
        </div>
        <aside className="shell flex w-full max-w-md flex-col gap-2 rounded-3xl p-2.5 lg:w-[26rem] lg:gap-5 lg:p-6">
          {children}
        </aside>
      </main>
    </div>
  )
}
