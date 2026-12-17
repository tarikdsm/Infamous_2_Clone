import { ok, equal, deepEqual } from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { catalog, serve, range } from './serve.mjs'

const root=fileURLToPath(new URL('../dist/',import.meta.url))
const files=catalog(root)
const listing=readdirSync(root,{recursive:true,withFileTypes:true})
ok(listing.every(f=>!f.isSymbolicLink()),'Link simbólico na distribuição')
equal(listing.filter(f=>f.isFile()).length,files.size,'Arquivo desconhecido ou oculto na distribuição')
const permitted=/^(?:index\.html|marca\.svg|art\/[\w-]+\.webp|music\/[\w-]+\.mp3|licenses\/[\w-]+\.txt|assets\/[\w.-]+\.(?:js|css|woff2?))$/
for(const [key,file] of files) {
  ok(permitted.test(key),'Artefato fora do catálogo '+key)
  ok(file.size>0,'Arquivo vazio '+key)
  if(!/\.(?:html|css|js|svg)$/.test(key)) continue
  const content=readFileSync(file.path,'utf8')
  ok(!/OPEN_?ROUTER_API|sk-or-v\d+-|github_pat_\w+|BEGIN [A-Z ]*PRIVATE KEY|\.env\.local|api\.openrouter\.ai|openrouter\.ai\/api|\blocalhost:\d|\b127\.0\.0\.1:\d/i.test(content),'Dado privado ou endereço de desenvolvimento em '+key)
}
for (const name of ['art/ceu.webp','art/porto.webp','art/noite.webp','art/tempestade.webp','music/baia.mp3','music/carga.mp3','music/pulso.mp3','index.html','marca.svg']) ok(files.has(name),name)
// These bundles have no dependencies on the DOM. Loading them here
// catches reverse imports and access to uninitialized module bindings
// that would be masked by the single-file (offline) bundle.
for(const module of ['porto-ambar','iris','frota']){
  const filesForModule=[...files].filter(([name])=>name.startsWith('assets/'+module+'-') && name.endsWith('.js'))
  equal(filesForModule.length,1,'Pacote ausente ou repetido • '+module)
  await import(pathToFileURL(filesForModule[0][1].path).href)
}
deepEqual(range('bytes=-9',100),{start:91,end:99})
deepEqual(range('bytes=63-',100),{start:63,end:99})
deepEqual(range('bytes=37-200',100),{start:37,end:99})
equal(range('bytes=6-5',100),null)
equal(range('bytes=100-',100),null)
const {server,url}=await serve({port:0,base:'/projeto/'})
try {
  for(const path of ['.env','.git/config','%2e%2e%2f.env','src/main.ts','tools/lab.html','..%5C.env','outro']) {
    equal((await fetch(url+path,{method:'HEAD'})).status,404,path)
  }
  const response=await fetch(url+'music/baia.mp3',{headers:{Range:'bytes=20-29'}})
  equal(response.status,206)
  equal((await response.arrayBuffer()).byteLength,10)
  for(const key of files.keys()) {
    const response=await fetch(url+key,{method:'HEAD'})
    equal(response.status,200,key)
    equal(Number(response.headers.get('content-length')),files.get(key).size)
  }
} finally {server.close()}
console.log('Pacote validado • '+files.size+' arquivos • '+[...files.values()].reduce((s,f)=>s+f.size,0)+' bytes')
