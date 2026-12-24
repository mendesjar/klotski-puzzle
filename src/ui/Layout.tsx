import type { ComponentProps, ReactNode } from 'react'
import { Board } from './Board'
import { Pad } from './Device'
import { Icon } from './Icon'

interface Props {
  title: ReactNode
  nav: ReactNode
  /** Conteúdo do visor. */
  screen: ReactNode
  pad: ComponentProps<typeof Pad>
  board: ComponentProps<typeof Board>
  /** Conteúdo do painel ao lado (ou abaixo, no celular). */
  children: ReactNode
}

/** Estrutura comum às telas: cabeçalho, console com o tabuleiro e painel. */
export function Layout({ title, nav, screen, pad, board, children }: Props) {
  return (
    <div className="flex min-h-dvh flex-col items-center gap-2 px-3 py-2 lg:justify-center lg:gap-6 lg:py-4">
      <header className="flex w-full max-w-md items-center justify-between whitespace-nowrap lg:max-w-4xl">
        <h1 className="text-lg font-bold lg:text-2xl">{title}</h1>
        {nav}
      </header>
      <main className="flex w-full flex-col items-center gap-2 lg:w-auto lg:flex-row lg:items-stretch lg:gap-8">
        <div className="shell relative z-10 rounded-[1.75rem] p-2 lg:p-4">
          <div className="mb-2 flex h-28 items-center justify-between gap-2 px-2 lg:mb-3 lg:h-32">
            <div className="w-16 text-center text-sm font-bold">
              <div className="mx-auto mb-1 size-9">
                <Icon spec={board.theme.pieces.hero.icon} />
              </div>
              Klotski
            </div>
            <div
              className="flex h-28 w-24 flex-col items-center justify-between gap-1.5 rounded-xl bg-[#17191a] p-2 font-lcd text-sm leading-none text-[#f3f5ea] shadow-[inset_0_0_0_2px_#000,0_1px_0_rgb(255_255_255/0.5)] lg:h-32 lg:w-28"
              aria-live="polite"
            >
              {screen}
            </div>
            <Pad {...pad} />
          </div>
          <Board {...board} />
        </div>
        <aside className="shell flex w-full max-w-md flex-col gap-2 rounded-3xl p-2.5 lg:w-[26rem] lg:gap-5 lg:p-6">
          {children}
        </aside>
      </main>
    </div>
  )
}
