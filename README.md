# Klotski

Quebra-cabeça de deslizar peças, inspirado nos consoles magnéticos de Klotski. Feito com React 19, Vite 8 e Tailwind CSS 4.

## Como se joga

1. O visor mostra uma fase sorteada. Arraste as peças da bandeja e monte o mesmo padrão no tabuleiro. Elas se encaixam como ímãs. Toque numa peça dupla para girá-la, ou aperte `R` com ela na mão.
2. Com o padrão completo, aperte ○ para começar.
3. Deslize as peças pelas duas casas livres até a peça principal cobrir a área tracejada, embaixo no centro. Com uma peça em foco, as setas do teclado também a movem.

Em **Personalizar** há temas prontos, e dá para mudar cores, ícones (inclusive emoji) e o texto das peças. As escolhas ficam salvas no navegador.

## Duelo

Em **Duelo**, crie uma sala e mande o link. Os dois resolvem a mesma fase, cada um na sua hora, e a rodada fecha quando ambos terminam: vence o menor tempo e o placar da sala soma um ponto.

- A fase só aparece ao apertar **Começar**, já montada. O relógio é do servidor: recarregar a página ou reiniciar as peças não zera o tempo.
- Não há dicas. Desistir dá a rodada ao adversário.
- O navegador guarda seu lugar na sala. Para testar os dois jogadores no mesmo computador, abra o segundo em uma janela anônima.

As salas ficam na memória do servidor: somem quando ele reinicia ou após 24 horas sem uso. Por isso o duelo precisa de **um** processo Node sempre ligado e não funciona em hospedagem estática ou serverless.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento, já com os duelos. Com `-- --host`, abre para a rede local |
| `npm run build` | Checagem de tipos e build de produção |
| `npm start` | Servidor de produção (depois do build). Porta em `PORT`, padrão 3000 |
| `npm test` | Testes das regras, do resolvedor e das salas |
| `npm run lint` | ESLint |

## Código

- `src/game/board.ts`: regras, colisão e encaixe magnético.
- `src/game/solver.ts`: sorteio de fases (sempre com solução), mínimo de movimentos e dicas. Roda num Web Worker.
- `server/rooms.ts`: salas, relógio, conferência da solução e placar dos duelos.
- `src/screens/`: telas Solo e Duelo.
- `src/theme.ts`: temas prontos. Para criar outro, acrescente um item a `THEMES`.
- `src/ui/pixelIcons.ts`: ícones 8x8.

Requer Node 22.18 ou mais novo. O TypeScript está na 6.0 porque o `typescript-eslint` ainda não aceita a 7.
