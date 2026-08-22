import { defineConfig } from 'vite'

export default defineConfig({
  esbuild: { jsxImportSource: 'hono/jsx/dom' },
  build: { outDir: 'dist' },
})
