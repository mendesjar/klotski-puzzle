import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { duelApi } from './server/api.ts'

/** Em desenvolvimento, o próprio Vite responde pelos duelos. */
const duel = (): Plugin => ({
  name: 'klotski-duel',
  configureServer: (server) => void server.middlewares.use(duelApi()),
  configurePreviewServer: (server) => void server.middlewares.use(duelApi()),
})

export default defineConfig({
  plugins: [react(), tailwindcss(), duel()],
})
