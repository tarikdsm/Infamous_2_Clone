import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  envDir: false,
  build: {
    target: 'es2022',
    assetsInlineLimit: 2048,
    // Keep engine code cached across changes to the city or gameplay.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /[\\/]three[\\/]build[\\/]three\.core\.js$/ },
            { name: 'three-renderer', test: /[\\/]three[\\/]build[\\/]three\.module\.js$/ },
          ],
        },
      },
    },
  },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
})
