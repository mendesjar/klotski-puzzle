/* O que o site e o servidor (server/worker.ts) combinam entre si. */

export const PING = 'ping'
export const PONG = 'pong'
/** Código de fechamento: o mesmo jogador abriu outra conexão. */
export const REPLACED = 4001
export const MAX_MESSAGE = 64_000
