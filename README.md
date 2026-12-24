# Klotski

Quebra-cabeça de deslizar peças, inspirado nos consoles magnéticos de Klotski. Feito com React 19, Vite 8 e Tailwind CSS 4.

## Como se joga

1. O visor mostra uma fase sorteada. Arraste as peças da bandeja e monte o mesmo padrão no tabuleiro. Elas se encaixam como ímãs. Toque numa peça dupla para girá-la, ou aperte `R` com ela na mão.
2. Com o padrão completo, a fase está valendo: o relógio começa quando você arrastar a primeira peça.
3. Deslize as peças pelas duas casas livres até a peça principal cobrir a área tracejada, embaixo no centro. Arrastar uma peça contra outra empurra as duas, se houver espaço depois; cada peça que anda conta um movimento. Com uma peça em foco, as setas do teclado também a movem.

Em **Personalizar** há temas prontos, e dá para mudar cores, ícones (inclusive emoji) e o texto das peças. As escolhas ficam salvas no navegador.

## Aulas

O botão **Aulas**, embaixo do ícone do console, abre nove aulas, do nível fácil ao difícil: seis de blocos e três de números. A peça principal, com o ícone do tema escolhido, é o professor: ela explica uma ideia por vez e mostra o gesto, e quem joga executa no tabuleiro. **Me mostre** revela o próximo movimento. O navegador lembra as aulas concluídas e em que passo cada uma parou, com as peças no lugar.

## Números

O botão **Números**, no topo, troca para o jogo tradicional: 15 peças numeradas e uma casa vazia, para pôr em ordem. Duas peças presas fecham a última linha, como no console de verdade. Toque ou arraste uma peça; se houver outras entre ela e a casa vazia, a fileira inteira anda. O nível define o quanto as peças são embaralhadas, e toda fase tem solução. Não há dicas nem estrelas nesse modo.

## Duelo

Em **Duelo**, crie uma sala e mande o link. Os dois resolvem a mesma fase, cada um na sua hora, e a rodada fecha quando ambos terminam, quando um desiste ou quando o relógio de um passa do tempo do outro: vence o menor tempo e o placar da sala soma um ponto.

- A fase já aparece montada, e o relógio de cada um começa quando ele arrasta a primeira peça. Recarregar a página ou reiniciar as peças não zera o tempo.
- Quem criou a sala pode jogar antes de o convidado entrar. Depois disso, só dá para começar com o adversário presente.
- **Encostar** dispensa o código: os dois abrem essa opção e batem um celular no outro. Cada um vê um desenho e, se forem iguais, é só confirmar. Sem sensor de movimento, basta apertar **Tocar juntos** ao mesmo tempo. O iPhone pede permissão para o sensor e não vibra, porque o Safari não permite.
- Não há dicas. Desistir encerra a rodada na hora, com vitória do adversário.
- Vale para os blocos e para os números. O modo e o nível podem ser trocados por qualquer um dos dois até alguém começar a rodada. A troca aparece para ambos.
- Os emojis na lateral direita aparecem animados na tela do adversário, com som e vibração.
- **Sair** encerra o duelo para os dois. Sair no meio de uma rodada conta como desistência.
- O navegador guarda a sala. Para testar os dois jogadores no mesmo computador, abra o segundo em uma janela anônima.

Os navegadores conversam por um servidor pequeno na Cloudflare (pasta `server/`), que só repassa os recados e junta quem bate os aparelhos; ele não guarda nada. Por isso o duelo funciona em qualquer rede, inclusive no 4G. A fase sai do código da sala, e os tempos são trocados quando os dois estão com a sala aberta. Cada navegador mede o próprio tempo, então é um duelo entre amigos, sem proteção contra trapaça.

## Sem internet

Depois da primeira visita com internet, o site abre e o modo solo funciona offline: `offline/sw.js` guarda todos os arquivos do build no aparelho. O duelo precisa de conexão. Pelo menu do navegador dá para adicionar o jogo à tela inicial, como um app.

## Publicar

O build é estático: qualquer hospedagem de arquivos serve. Na Vercel, basta importar o repositório; ela reconhece o Vite sozinha.

O servidor de duelos vai para a Cloudflare, onde o plano gratuito basta:

```
cd server
npm install
npx wrangler login
npm run deploy
```

O endereço que aparece no fim vai na variável de ambiente `VITE_DUEL_SERVER` da hospedagem do site (na Vercel, em Settings → Environment Variables), trocando `https` por `wss`. Se o site mudar de domínio, inclua o novo em `ORIGINS`, no `server/worker.ts`. Mudanças em `server/` não sobem com o site: é preciso rodar `npm run deploy` de novo.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run dev` em `server/` | Servidor de duelos local, necessário para testar o duelo |
| `npm run build` | Checagem de tipos e build de produção |
| `npm test` | Testes das regras, do resolvedor e do duelo |
| `npm run lint` | ESLint |

## Código

- `src/game/board.ts`: regras, colisão e encaixe magnético.
- `src/game/solver.ts`: sorteio de fases (sempre com solução), mínimo de movimentos e dicas. Roda num Web Worker.
- `src/duel/room.ts`: rodadas, tempos e placar do duelo. `socket.ts` mantém a conexão com o servidor, `link.ts` troca o estado da sala, e `meeting.ts` cuida de quem encosta os aparelhos.
- `server/worker.ts`: servidor de duelos.
- `src/screens/`: telas Solo, Duelo e Aulas.
- `src/learn/lessons.ts`: conteúdo das aulas. Cada passo tem uma fala, um tabuleiro desenhado em texto e um objetivo; o teste ao lado confere se todos têm solução.
- `src/theme.ts`: temas prontos. Para criar outro, acrescente um item a `THEMES`.
- `src/ui/pixelIcons.ts`: ícones 8x8.

O TypeScript está na 6.0 porque o `typescript-eslint` ainda não aceita a 7.

## Créditos

Emojis animados: [Noto Animated Emoji](https://googlefonts.github.io/noto-emoji-animation/), do Google, sob licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
