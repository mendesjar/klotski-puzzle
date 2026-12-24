import type { Piece, Point } from '../game/board'
import type { Mode } from '../game/challenge'
import { EXIT, type Goal } from '../game/goal'
import { numberPieces } from '../game/numbers'
import type { Difficulty } from '../game/solver'

export interface Step {
  /** Fala do professor ao começar e depois de cumprido. */
  say: string
  done: string
  /** Sem peças, continua de onde o passo anterior parou. */
  pieces?: Piece[]
  goal: Goal
  /** Começa na bandeja: a tarefa é montar o padrão. */
  build?: boolean
  /** O professor mostra cada movimento sem ninguém pedir. */
  guided?: boolean
  /** Primeiro gesto a mostrar, quando não é o do caminho mais curto. */
  show?: { id: string; to: Point }
  /** Máximo de movimentos. */
  limit?: number
}

export interface Lesson {
  id: string
  name: string
  mode: Mode
  difficulty: Difficulty
  steps: Step[]
}

/** Tabuleiro desenhado em texto: cada letra é uma peça, H é a principal e o ponto é casa livre. */
export function board(...rows: string[]): Piece[] {
  const cells = new Map<string, Point[]>()
  rows.forEach((row, y) =>
    [...row].forEach((id, x) => {
      if (id !== '.') cells.set(id, [...(cells.get(id) ?? []), { x, y }])
    }),
  )
  return [...cells].map(([id, covered]) => {
    const x = Math.min(...covered.map((c) => c.x))
    const y = Math.min(...covered.map((c) => c.y))
    const w = Math.max(...covered.map((c) => c.x)) - x + 1
    const h = Math.max(...covered.map((c) => c.y)) - y + 1
    return { id, x, y, w, h, kind: w * h === 4 ? 'hero' : w * h === 2 ? 'domino' : 'small' }
  })
}

const hero = (x: number, y: number): Goal => ({ place: { x, y, w: 2, h: 2 } })
const domino = (x: number, y: number, w: number, h: number): Goal => ({ place: { x, y, w, h } })
const clear = (...cells: [number, number][]): Goal => ({ clear: cells.map(([x, y]) => ({ x, y })) })
/** Cada número na própria casa. */
const home = (...numbers: number[]): Goal => ({ numbers: Object.fromEntries(numbers.map((n) => [n, n - 1])) })
const upTo = (last: number) => Array.from({ length: last }, (_, i) => i + 1)

export const LESSONS: Lesson[] = [
  {
    id: 'steps',
    name: 'Primeiros passos',
    mode: 'blocks',
    difficulty: 'easy',
    steps: [
      {
        say: 'Oi! Eu sou a peça principal. Minha saída é a área tracejada. Me arraste até lá!',
        done: 'Isso! Toda fase termina assim: comigo na saída.',
        pieces: board('.HH.', '.HH.', '....', '....', '....'),
        goal: EXIT,
        guided: true,
      },
      {
        say: 'Peças não pulam umas sobre as outras. Tire a pequena do caminho e me traga.',
        done: 'Boa! Primeiro abre-se o caminho, depois eu passo.',
        pieces: board('.HH.', '.HH.', '....', '.a..', '....'),
        goal: EXIT,
        guided: true,
        show: { id: 'a', to: { x: 0, y: 3 } },
      },
      {
        say: 'Dá para empurrar! Arraste a peça da ponta contra a outra, até o fim.',
        done: 'As duas andaram num arrasto só. Cada uma conta um movimento.',
        pieces: board('.HH.', '.HH.', '....', 'ab..', '....'),
        goal: clear([0, 3], [1, 3]),
        guided: true,
        show: { id: 'a', to: { x: 2, y: 3 } },
      },
      {
        say: 'A fase começa por um padrão. Copie! Toque na dupla para girar.',
        done: 'Montou! No jogo, o padrão aparece no visor do console.',
        pieces: board('aHHb', 'aHHb', 'cc.d', '....', '....'),
        goal: EXIT,
        build: true,
      },
      {
        say: 'Agora uma fase de verdade, sem ajuda. Se travar, toque em Me mostre.',
        done: 'Você resolveu a sua primeira fase inteira!',
        pieces: board('a.bc', 'deec', 'dHHf', 'gHHh', 'gi.h'),
        goal: EXIT,
      },
    ],
  },
  {
    id: 'gaps',
    name: 'As casas livres',
    mode: 'blocks',
    difficulty: 'easy',
    steps: [
      {
        say: 'Só há duas casas livres, e tudo depende delas. Faça o vazio subir até as casas que brilham.',
        done: 'Viu? A peça desce e o vazio sobe. É ele que você conduz.',
        pieces: board('aHHb', 'aHHb', 'cdde', 'cfge', 'h..i'),
        goal: clear([1, 3], [2, 3]),
        guided: true,
      },
      {
        say: 'Continue: traga o vazio para logo abaixo de mim.',
        done: 'Agora tenho duas casas livres lado a lado, bem embaixo.',
        goal: clear([1, 2], [2, 2]),
        guided: true,
      },
      {
        say: 'Sou larga: só desço com as duas livres. Pode me puxar!',
        done: 'E o vazio foi parar em cima de mim. Sempre trocamos de lugar.',
        goal: hero(1, 1),
        guided: true,
      },
      {
        say: 'Aqui o vazio está separado. Junte as duas casas embaixo de mim, sem ajuda.',
        done: 'Casas livres juntas valem muito mais do que separadas.',
        pieces: board('aHHb', 'aHHb', 'cdfe', 'cg.e', '.hij'),
        goal: clear([1, 2], [2, 2]),
      },
      {
        say: 'Hora da prova! Pense sempre: onde preciso do vazio agora?',
        done: 'Você já pensa pelo vazio. É o segredo do jogo!',
        pieces: board('ab.c', 'dbef', '.HHf', 'gHHh', 'ijkh'),
        goal: EXIT,
      },
    ],
  },
  {
    id: 'dominoes',
    name: 'Peças duplas',
    mode: 'blocks',
    difficulty: 'medium',
    steps: [
      {
        say: 'Dupla deitada só desce com duas casas livres lado a lado. Abra espaço e desça a do meio.',
        done: 'Deitada ela é teimosa: precisa das duas casas.',
        pieces: board('aHHb', 'aHHb', 'cdde', 'c.fe', 'g.hi'),
        goal: domino(1, 3, 2, 1),
        guided: true,
      },
      {
        say: 'Em pé é outra história: basta uma casa livre na coluna. Desça a dupla da direita.',
        done: 'Em pé, a dupla passa por corredores estreitos.',
        pieces: board('aHHb', 'aHHb', 'ccde', 'ffg.', 'hij.'),
        goal: domino(3, 2, 1, 2),
        guided: true,
      },
      {
        say: 'Dupla em pé no meio me bloqueia. Estacione uma delas na lateral direita.',
        done: 'Duplas em pé nas laterais deixam o meio livre para mim.',
        pieces: board('aHHb', 'aHHb', 'ecd.', 'fcdg', 'h.ij'),
        goal: domino(3, 2, 1, 2),
      },
      {
        say: 'Fase média! Cuide das duplas deitadas: elas travam a parte de baixo.',
        done: 'Três duplas deitadas e você passou por todas!',
        pieces: board('cabb', 'edHH', 'fdHH', 'ii..', 'jjgh'),
        goal: EXIT,
      },
    ],
  },
  {
    id: 'detour',
    name: 'Dar a volta',
    mode: 'blocks',
    difficulty: 'medium',
    steps: [
      {
        say: 'As pequenas passam em qualquer fresta. Use as duas para abrir espaço embaixo de mim.',
        done: 'Duas pequenas juntas liberam o lugar de uma dupla.',
        pieces: board('aHHb', 'aHHb', 'cfge', 'cdde', 'h..i'),
        goal: clear([1, 2], [2, 2]),
        guided: true,
      },
      {
        say: 'Descer reto nem sempre dá. Aqui o caminho é pela direita: me leve até a marca.',
        done: 'Eu me afastei da saída e mesmo assim cheguei mais perto de resolver.',
        pieces: board('fcab', 'fHHb', 'gHHe', 'd..i', 'jjhk'),
        goal: hero(2, 2),
      },
      {
        say: 'Desça pela lateral, até o canto.',
        done: 'Do canto, falta só um passo de lado.',
        goal: hero(2, 3),
      },
      {
        say: 'Agora libere o lado e me leve à saída.',
        done: 'Deu a volta completa! Canto e depois lado: guarde esse truque.',
        goal: EXIT,
      },
      {
        say: 'Prova: comece do alto e escolha o caminho. Travou? Me mostre dá um empurrão.',
        done: 'Essa já era quase difícil. Você está pronto para o próximo nível!',
        pieces: board('aHHb', 'cHHd', 'cefg', '.efh', 'i.jk'),
        goal: EXIT,
      },
    ],
  },
  {
    id: 'backwards',
    name: 'De trás para frente',
    mode: 'blocks',
    difficulty: 'hard',
    steps: [
      {
        say: 'Fase difícil se pensa pelo fim. Veja como ela termina e resolva este pedaço.',
        done: 'Guarde esta posição: eu no canto esquerdo. É para cá que vamos.',
        pieces: board('edac', 'edbc', '..gj', 'HHii', 'HHfh'),
        goal: EXIT,
      },
      {
        say: 'Esta é a mesma fase, do começo. Primeira meta: me leve ao meio.',
        done: 'Metas pequenas transformam uma fase enorme em várias fáceis.',
        pieces: board('HHab', 'HH.c', 'defc', 'degh', '.iij'),
        goal: hero(1, 1),
      },
      {
        say: 'Segunda meta: a lateral esquerda, na altura da marca.',
        done: 'Quase na posição que você já conhece!',
        goal: hero(0, 2),
      },
      {
        say: 'Terceira meta: o canto de baixo.',
        done: 'Reconheceu? Daqui você já sabe terminar.',
        goal: hero(0, 3),
      },
      {
        say: 'Agora é só repetir o final. Me leve à saída!',
        done: 'Você resolveu uma fase longa sem se perder!',
        goal: EXIT,
      },
    ],
  },
  {
    id: 'long',
    name: 'Fase longa',
    mode: 'blocks',
    difficulty: 'hard',
    steps: [
      {
        say: 'Antes, um aquecimento: resolva em até 11 movimentos. Pense antes de arrastar!',
        done: 'Poucos movimentos, muita cabeça. É assim que vêm as três estrelas.',
        pieces: board('aebd', 'ffbc', 'igHH', '..HH', 'jjhk'),
        goal: EXIT,
        limit: 11,
      },
      {
        say: 'Agora uma de 50 movimentos! Vamos por metas. A primeira parece errada: o canto de cima.',
        done: 'Às vezes é preciso recuar para arrumar as peças de baixo.',
        pieces: board('aHHb', '.HHc', 'ddec', 'fghh', 'ij.k'),
        goal: hero(0, 0),
      },
      {
        say: 'Desça uma linha pela esquerda. É a parte mais trabalhosa: tire as deitadas da frente.',
        done: 'O pior já passou!',
        goal: hero(0, 1),
      },
      {
        say: 'Continue pela esquerda, até o canto de baixo.',
        done: 'Você conhece este lugar, não é?',
        goal: hero(0, 3),
      },
      {
        say: 'O final você já sabe. Me leve para casa!',
        done: 'Cinquenta movimentos! Nenhuma fase assusta mais você.',
        goal: EXIT,
      },
    ],
  },
  {
    id: 'numbers-touch',
    name: 'Tocar e deslizar',
    mode: 'numbers',
    difficulty: 'easy',
    steps: [
      {
        say: 'Aqui o objetivo é pôr de 1 a 15 em ordem. Toque no 15 e ele vai para a casa vazia.',
        done: 'Em ordem! A casa vazia sempre termina no canto.',
        pieces: numberPieces([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15]),
        goal: home(15),
        guided: true,
      },
      {
        say: 'Dá para mover a fileira toda de uma vez. Toque no 15 de novo.',
        done: 'Três peças num toque só!',
        pieces: numberPieces([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 13, 14, 15]),
        goal: home(13, 14, 15),
        guided: true,
        show: { id: 'n15', to: { x: 2, y: 3 } },
      },
      {
        say: 'Na vertical também funciona. Toque no 12.',
        done: 'Fileira ou coluna, tanto faz.',
        pieces: numberPieces([1, 2, 3, 4, 5, 6, 7, 0, 9, 10, 11, 8, 13, 14, 15, 12]),
        goal: home(8, 12),
        guided: true,
        show: { id: 'n12', to: { x: 3, y: 2 } },
      },
      {
        say: 'Sua vez: poucas peças fora do lugar. Ponha tudo em ordem!',
        done: 'Tudo no lugar! Você já joga o nível fácil.',
        pieces: numberPieces([1, 2, 3, 4, 5, 6, 8, 12, 9, 10, 15, 11, 13, 14, 7, 0]),
        goal: home(...upTo(15)),
      },
    ],
  },
  {
    id: 'numbers-rows',
    name: 'Linha por linha',
    mode: 'numbers',
    difficulty: 'medium',
    steps: [
      {
        say: 'Não arrume tudo ao mesmo tempo. Comece pelo 1 e pelo 2, sem olhar o resto.',
        done: 'Agora não mexa mais neles.',
        pieces: numberPieces([2, 6, 3, 8, 5, 1, 4, 0, 9, 14, 12, 15, 10, 11, 13, 7]),
        goal: home(1, 2),
      },
      {
        say: 'O truque do canto: com o 3 na ponta e o 4 embaixo dele, os dois entram girando.',
        done: 'Linha pronta! Esse truque serve para o fim de toda linha.',
        pieces: numberPieces([1, 2, 0, 3, 5, 6, 7, 4, 9, 10, 11, 8, 13, 14, 15, 12]),
        goal: home(1, 2, 3, 4),
        guided: true,
      },
      {
        say: 'Prepare o truque você: 3 na ponta e 4 logo abaixo, como nas marcas.',
        done: 'Perfeito, está armado.',
        pieces: numberPieces([1, 2, 4, 8, 5, 6, 3, 11, 9, 0, 10, 12, 13, 14, 7, 15]),
        goal: { numbers: { 1: 0, 2: 1, 3: 3, 4: 7 } },
      },
      {
        say: 'Traga a casa vazia para o lado do 3 e gire os dois.',
        done: 'Primeira linha completa, sem ajuda!',
        goal: home(1, 2, 3, 4),
      },
      {
        say: 'Prova: faça a segunda linha do mesmo jeito. 5 e 6, depois 7 na ponta e 8 embaixo.',
        done: 'Metade do tabuleiro pronta. O nível médio é seu!',
        pieces: numberPieces([1, 2, 3, 4, 6, 9, 5, 11, 10, 8, 0, 7, 13, 14, 15, 12]),
        goal: home(...upTo(8)),
      },
    ],
  },
  {
    id: 'numbers-end',
    name: 'As últimas linhas',
    mode: 'numbers',
    difficulty: 'hard',
    steps: [
      {
        say: 'As duas últimas linhas vão por colunas. Com o 13 em cima e o 9 ao lado, é só girar.',
        done: 'Primeira coluna pronta: 9 em cima, 13 embaixo.',
        pieces: numberPieces([1, 2, 3, 4, 5, 6, 7, 8, 13, 9, 10, 11, 0, 14, 15, 12]),
        goal: home(...upTo(9), 13),
        guided: true,
      },
      {
        say: 'Agora arme você: 13 no lugar do 9, e o 9 ao lado dele.',
        done: 'Armado! É o truque do canto, só que deitado.',
        pieces: numberPieces([1, 2, 3, 4, 5, 6, 7, 8, 14, 10, 0, 12, 9, 13, 11, 15]),
        goal: { numbers: { ...Object.fromEntries(upTo(8).map((n) => [n, n - 1])), 13: 8, 9: 9 } },
      },
      {
        say: 'Traga a casa vazia para baixo do 13 e gire.',
        done: 'Mais uma coluna resolvida.',
        goal: home(...upTo(9), 13),
      },
      {
        say: 'Mesma coisa na próxima coluna: 14 no lugar do 10, 10 ao lado, e gire.',
        done: 'Sobraram só três peças!',
        pieces: numberPieces([1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 14, 10, 13, 11, 0, 15]),
        goal: home(...upTo(10), 13, 14),
      },
      {
        say: 'As três últimas só precisam rodar no quadrado até encaixar.',
        done: 'Fim! Agora você conhece o método inteiro.',
        pieces: numberPieces([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 11, 13, 14, 12, 0]),
        goal: home(...upTo(15)),
        guided: true,
      },
      {
        say: 'Prova final: da segunda linha até o fim, tudo por sua conta.',
        done: 'Você sabe resolver qualquer tabuleiro. Parabéns!',
        pieces: numberPieces([1, 2, 3, 4, 5, 6, 14, 8, 7, 9, 0, 12, 13, 10, 15, 11]),
        goal: home(...upTo(15)),
      },
    ],
  },
]
