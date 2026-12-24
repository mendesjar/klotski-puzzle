/*
 * Guarda o jogo no aparelho para abrir sem internet. O build preenche a versão e a
 * lista de arquivos (ver vite.config.ts).
 *
 * Uma versão nova só assume quando todas as abas da anterior fecham. Até lá, cada
 * aba continua com os arquivos com que abriu.
 */
const CACHE = 'klotski-__VERSION__'
const FILES = __FILES__
/** Com sinal fraco, melhor abrir a cópia guardada do que esperar. */
const PATIENCE = 3000

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => names.filter((name) => name.startsWith('klotski-') && name !== CACHE))
      .then((old) => Promise.all(old.map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  )
})

// A resposta é a mesma para qualquer origem, mesmo quando o servidor manda `Vary: Origin`.
const saved = (request) => caches.open(CACHE).then((cache) => cache.match(request, { ignoreVary: true }))

/** Com internet, abre sempre a versão mais nova. */
async function openPage(request) {
  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(PATIENCE) })
    if (response.ok) return response
  } catch {
    // Sem internet ou lenta demais: usa a cópia.
  }
  return (await saved('/')) ?? fetch(request)
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  if (request.mode === 'navigate') event.respondWith(openPage(request))
  else event.respondWith(saved(request).then((copy) => copy ?? fetch(request)))
})
