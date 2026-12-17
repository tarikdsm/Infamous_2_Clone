import { strict as assert } from 'node:assert'
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'
import { windowsLaunchers } from './windows.mjs'

// Keep the offline artifact out of the source tree. It contains only resources
// from this explicit manifest plus code and CSS compiled by Vite.
const data=(src,type)=>'data:'+type+';base64,'+readFileSync('public/'+src).toString('base64')
const cover=data('art/porto.webp','image/webp')
const icon=data('marca.svg','image/svg+xml')
const sources={}
for(const name of ['ceu','noite','tempestade']) {
  const path='art/'+name+'.webp'
  sources[path]=data(path,'image/webp')
}
for(const name of ['baia','carga','pulso']) {
  const path='music/'+name+'.mp3'
  sources[path]=data(path,'audio/mpeg')
}
const result=await build({
  configFile:false,envDir:false,publicDir:false,base:'./',logLevel:'error',
  build:{
    target:'es2022',write:false,cssCodeSplit:false,minify:true,assetsInlineLimit:1000000,
    lib:{entry:'src/main.ts',name:'LinhaViva',formats:['iife']},
    rolldownOptions:{output:{codeSplitting:false}},
  },
  plugins:[{
    name:'portable-resources',
    load(id) {
      if(resolve(id)===resolve('src/resources.ts')) {
        return 'const sources='+JSON.stringify(sources)+'; export const resource=key=>sources[key]'
      }
    },
  }],
})
const bundle=Array.isArray(result)?result[0]:result
const scripts=bundle.output.filter(x=>x.type==='chunk')
const styles=bundle.output.filter(x=>x.fileName.endsWith('.css'))
assert.equal(scripts.length,1)
assert.equal(styles.length,1)
const code=scripts[0].code.replace(/<\/script/gi,'<\\/script')
const css=String(styles[0].source).replace(/url\(["']?(?:\.\.?)?\/art\/porto\.webp["']?\)/g,()=> 'url("'+cover+'")')
assert(css.includes('data:image/webp'))
assert(code.includes('data:audio/mpeg') && code.includes('data:image/webp'))
const licenses=['three','Barlow','BarlowCondensed'].map(name=>readFileSync('public/licenses/'+name+'.txt','utf8')).join('\n\n')
const html=readFileSync('index.html','utf8')
  .replace('<link rel="preload" href="./art/porto.webp" as="image">','')
  .replace('./marca.svg',()=>icon)
  .replace('</head>',()=>'<style>'+css+'</style>\n</head>')
  .replace('<script type="module" src="/src/main.ts"></script>',()=>'<script>'+code+'</script>')
  .replace('</body>',()=>'<template id="third-party-notices">'+licenses.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template>\n</body>')
assert(!html.includes('src="/src/') && !html.includes('sk-or-v1-'))
mkdirSync('output',{recursive:true})
writeFileSync('output/Linha-Viva.html',html)
const {offline,online}=windowsLaunchers()
writeFileSync('output/Jogar-RTX.cmd',offline)
writeFileSync('output/Jogar-Online-RTX.cmd',online)
console.log('output/Linha-Viva.html • '+Buffer.byteLength(html)+' bytes')
