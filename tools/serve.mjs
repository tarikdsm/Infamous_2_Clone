// Static launcher for a production build. Only assets indexed under dist can be served.
import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../dist')
const types=new Map(Object.entries({
  html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',
  woff:'font/woff',woff2:'font/woff2',webp:'image/webp',svg:'image/svg+xml',mp3:'audio/mpeg',txt:'text/plain; charset=utf-8',
}))
export function catalog(folder=root) {
  const items=new Map()
  function visit(dir, prefix) {
    for (const entry of readdirSync(dir,{withFileTypes:true})) {
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue
      const name=prefix+entry.name
      const path=join(dir,entry.name)
      if (entry.isDirectory()) visit(path,name+'/')
      else if (entry.isFile()) {
        const type=types.get(name.split('.').pop())
        if(type) items.set(name,{path,type,size:statSync(path).size})
      }
    }
  }
  visit(folder,'')
  return items
}

export function range(header,size) {
  if(!header) return {start:0,end:size-1}
  const m=/^bytes=(\d*)-(\d*)$/.exec(header)
  if(!m || (!m[1]&&!m[2])) return null
  const start=m[1] ? Number(m[1]) : Math.max(0,size-Number(m[2]))
  const end=m[2]&&m[1] ? Math.min(size-1,Number(m[2])) : size-1
  return start<=end ? {start,end} : null
}

export async function serve({port=4174,base='/'}={}) {
  if(!existsSync(join(root,'index.html'))) throw new Error('Execute npm run build antes de iniciar o jogo.')
  const items=catalog()
  const server=createServer((req,res)=>{
    const fail=(status)=>{res.writeHead(status);res.end()}
    if(req.method!=='GET' && req.method!=='HEAD') return fail(405)
    const url=req.url.split('?')[0]
    if(!url.startsWith(base)) return fail(404)
    const file=items.get(url.slice(base.length)||'index.html')
    if(!file) return fail(404)
    const part=range(req.headers.range,file.size)
    if(!part) {
      res.setHeader('Content-Range','bytes */'+file.size)
      return fail(416)
    }
    const {start,end}=part
    res.setHeader('Content-Type',file.type)
    res.setHeader('Content-Length',end-start+1)
    res.setHeader('Accept-Ranges','bytes')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cache-Control','no-cache')
    if(req.headers.range) {
      res.statusCode=206
      res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+file.size)
    }
    if(req.method==='HEAD') {res.end();return}
    const stream=createReadStream(file.path,part)
    res.on('close',()=>stream.destroy())
    stream.on('error',()=>res.destroy())
    stream.pipe(res)
  })
  await new Promise((accept,reject)=>{
    function attempt(number) {
      const onError=e=>{
        if(e.code==='EADDRINUSE' && number<port+8) attempt(number+1)
        else reject(e)
      }
      server.once('error',onError)
      server.listen(number,'127.0.0.1',()=>{server.off('error',onError);accept()})
    }
    attempt(port)
  })
  const url='http://127.0.0.1:'+server.address().port+base
  return {url,server}
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const {url}=await serve()
  console.log('\nLinha Viva   •   '+url+'\n\nMantenha esta janela aberta durante a partida. Para encerrar, pressione Ctrl+C.')
  if(process.argv.includes('--open')) {
    const [command,...args]=process.platform==='win32'?['explorer.exe',url]:process.platform==='darwin'?['open',url]:['xdg-open',url]
    const child=spawn(command,args,{stdio:'ignore',detached:true,windowsHide:true})
    child.on('error',()=>console.log('Abra o endereço acima no navegador.'))
    child.unref()
  }
}
