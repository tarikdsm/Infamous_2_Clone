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
            { name: 'porto-ambar', includeDependenciesRecursively:false, test: /[\\/]src[\\/](?:city[\\/]|ferry[\\/]plan\.ts$|render[\\/](?:mirror|rainField)\.ts$|motion[\\/]visibility\.ts$)/ },
            // Rendering a car must not pull in the player's physics or the road network.
            { name: 'frota', includeDependenciesRecursively:false,
              test: /[\\/]src[\\/]traffic[\\/](?!(?:drivers|index|ride|roads)\.ts$)/ },
            // Keep the authored mesh and wardrobe independent of locomotion.
            { name: 'iris', includeDependenciesRecursively:false,
              test: /[\\/]src[\\/](?:wardrobe|hero[\\/](?:rig|flex|clothFloor|sculpt|headBraid|headStyles|headSlot|portrait|face|expression|respirator|eyes|limbs|outfit|material|pattern|boots|gauntlet|pants|drape))\.ts$/ },
            { name: 'three-core', test: /[\\/]three[\\/]build[\\/]three\.core\.js$/ },
            { name: 'three-renderer', test: /[\\/]three[\\/]build[\\/]three\.module\.js$/ },
          ],
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    // Keep captures, local experiments and temporary packages out of the watcher.
    watch: { ignored: ['**/output/**','**/.local/**','**/.tmp/**'] },
    fs: { deny: [
      '.env','.env.*','*.{crt,pem,key,p12,pfx,cer,der}','.npmrc','.yarnrc.yml','**/.git/**',
      '**/.local/*','**/.tmp/*','**/output/**','**/*.log',
    ] },
  },
  preview: { host: '127.0.0.1' },
})
