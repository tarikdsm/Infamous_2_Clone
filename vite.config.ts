import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  envDir: false,
  build: { target: 'es2022', assetsInlineLimit: 2048 },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
})
