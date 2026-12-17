// Transfer a real keyboard run between two independent browser profiles, online or offline.
import { strict as assert } from 'node:assert'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const dir='output/qa-progress/'
mkdirSync(dir,{recursive:true})
let browser,server
try {
  let [, , from, to]=process.argv
  if(!from) {
    server=await createServer({cacheDir:'.tmp/qa-transfer',server:{host:'127.0.0.1',port:5262,hmr:false,watch:null},logLevel:'error'})
    await server.listen()
    from=server.resolvedUrls.local[0]
  }
  to??=from
  const errors=[]
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--force-high-performance-gpu']})
  const open=async url=>{
    const p=await browser.newPage({viewport:{width:1440,height:810},acceptDownloads:true})
    p.setDefaultTimeout(22000)
    p.on('pageerror',e=>errors.push(e.message.slice(0,250)))
    p.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,250))})
    if(url.startsWith('file:')) await p.context().setOffline(true)
    await p.goto(url,{timeout:60000,waitUntil:'domcontentloaded'})
    await p.locator('[data-screen=home]').waitFor({timeout:60000})
    return p
  }
  const key=async(p,...keys)=>{
    for(const k of keys) {
      await p.keyboard.press(k)
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(null)))))
    }
  }
  const click=(p,action)=>p.locator('#content [data-action="'+action+'"]').click()
  const tab=async p=>{
    await click(p,'options')
    await key(p,'q')
    assert.equal((await p.locator('.chosen').textContent()).trim(),'Progresso')
  }
  const save=async(p,name)=>{
    const pending=p.waitForEvent('download')
    await click(p,'exportProgress')
    const file=await pending
    assert.equal(file.suggestedFilename(),'Linha-Viva-progresso.json')
    await file.saveAs(dir+name+'.json')
    return JSON.parse(readFileSync(dir+name+'.json','utf8'))
  }
  const apply=async(p,content,regex,keyboard=false)=>{
    const pending=p.waitForEvent('filechooser')
    if(keyboard) await key(p,'ArrowDown','Enter')
    else await click(p,'importProgress')
    const choose=await pending
    await choose.setFiles({name:'dados.json',mimeType:'application/json',buffer:Buffer.from(content)})
    await p.locator('#description').filter({hasText:regex}).waitFor()
  }
  const src=await open(from)
  await click(src,'play')
  await src.keyboard.down('Shift')
  await src.keyboard.down('w')
  await src.locator('#count').filter({hasText:/01/}).waitFor()
  await src.keyboard.up('w')
  await src.keyboard.up('Shift')
  await key(src,'t','Enter')
  await src.keyboard.down('Shift')
  await src.keyboard.down('w')
  await src.locator('#notice').filter({hasText:'Tempo de ouro'}).waitFor({timeout:30000})
  await src.keyboard.up('w')
  await src.keyboard.up('Shift')
  await key(src,'p')
  await tab(src)
  const exported=await save(src,'origem')
  assert.equal(exported.format,'linhaviva.progress')
  assert.ok(exported.records.reta<13.2 && exported.replays.reta.length>100)
  assert.ok(exported.cells.length>=1)
  assert.ok(!('settings' in exported))
  await src.close()
  console.log('OK • prova de ouro, gravação e coleta de células exportadas')
  const dest=await open(to)
  await dest.locator('[aria-label="Silenciar"]').click()
  await tab(dest)
  await apply(dest,JSON.stringify(exported),/combinado/,true)
  await dest.screenshot({path:dir+'progresso.png',animations:'disabled'})
  assert.deepEqual(await save(dest,'destino'),exported)
  await apply(dest,JSON.stringify(exported),/já tem/)
  await apply(dest,JSON.stringify({...exported,replays:{reta:'erro'}}),/Não foi possível/)
  await apply(dest,'0'.repeat(192*1024+1),/grande demais/)
  await apply(dest,'{',/Não foi possível/)
  assert.deepEqual(await save(dest,'apos-invalido'),exported)
  await dest.reload({waitUntil:'domcontentloaded'})
  await dest.locator('[data-screen=home]').waitFor({timeout:60000})
  await dest.locator('[aria-label="Ativar som"]').waitFor()
  await click(dest,'play')
  await key(dest,'m','e')
  assert.match(await dest.locator('.travel-info').innerText(),/Fantasma/)
  await key(dest,'Enter')
  await dest.keyboard.down('w')
  await dest.locator('#split:not([hidden])').waitFor()
  await dest.keyboard.up('w')
  await dest.screenshot({path:dir+'importado.png',animations:'disabled'})
  console.log('OK • arquivo idêntico, rejeição de arquivos inválidos, opções locais e fantasma no segundo perfil')
  await dest.close()
  const limited=await open(to)
  await limited.evaluate(()=>{
    const set=Storage.prototype.setItem
    window.restoreStorage=()=>{Storage.prototype.setItem=set}
    Storage.prototype.setItem=function() { throw new DOMException('Storage full','QuotaExceededError') }
  })
  await tab(limited)
  await apply(limited,JSON.stringify(exported),/carregado na sessão/)
  await limited.locator('.progress-note.unsaved').waitFor()
  await key(limited,'Escape')
  await limited.locator('#save-pending').waitFor()
  await limited.screenshot({path:dir+'pendente.png',animations:'disabled'})
  await limited.locator('#save-pending').click()
  assert.equal((await limited.locator('.chosen').textContent()).trim(),'Progresso')
  assert.deepEqual(await save(limited,'apos-falha'),exported)
  await key(limited,'Escape')
  await click(limited,'play')
  await key(limited,'p')
  await limited.locator('#save-pending').waitFor()
  await limited.screenshot({path:dir+'pausa-pendente.png',animations:'disabled'})
  await limited.evaluate(()=>window.restoreStorage())
  await key(limited,'Enter','p')
  await limited.locator('#save-pending').waitFor({state:'hidden'})
  await limited.reload({waitUntil:'domcontentloaded'})
  await limited.locator('[data-screen=home]').waitFor({timeout:60000})
  await tab(limited)
  assert.deepEqual(await save(limited,'recuperado'),exported)
  console.log('OK • aviso de quota, exportação da sessão, nova tentativa e recuperação de progresso e fantasma após recarregar')
  assert.deepEqual(errors,[])
} finally {
  await browser?.close()
  await server?.close()
}
