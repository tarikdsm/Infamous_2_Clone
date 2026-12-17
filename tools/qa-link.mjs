import assert from 'node:assert/strict'
import { scenario } from './qa-play.mjs'

// From the initial roof there is a short span through the centre of the sight.
await scenario('qa-link',5256,async ({
  page, at, visible, screen, text, check, shot, frames, key, connect, hold, tap
}) => {
  const prompt=at('#conductor:not([hidden]) #grapple')
  const charge=()=>page.evaluate(()=>new DOMMatrix(document.querySelector('#charge').style.transform).a)
  const checkTransfer=async device=>{
    await visible('#hud')
    assert.ok(await at('#mission').isHidden())
    if(device==='mouse')await page.mouse.down({button:'right'})
    else await hold({aim:1})
    await prompt.waitFor()
    await page.waitForTimeout(270)
    await check('#grapple',/Alcançar fio/)
    assert.match(await text('#grapple'),device==='ps'?/○/:device==='xbox'?/B/:/Q/)
    await shot(device+'-mira')
    assert.equal(await charge(),1)
    if(device==='mouse'){
      await key('q')
      await page.mouse.up({button:'right'})
    } else {
      await hold({aim:1,back:1})
      await hold()
    }
    await prompt.waitFor({state:'hidden'})
    const current=await charge()
    assert.ok(Math.abs(current-.85)<.01,device+' carga='+current)
    await shot(device+'-tracao')
    await page.waitForFunction(()=>new DOMMatrix(document.querySelector('#charge').style.transform).a>.999)
    await frames(3)
    await check('#hint',/correr|cruzamento|Saltar|Ascensão|corrida/)
    await shot(device+'-fio')
    console.log('OK •',device,'mira, tração, custo único e contato com carga no fio')
  }
  await key('Enter')
  await screen('play')
  await checkTransfer('mouse')
  for(const device of ['ps','xbox']){
    await key('m','Enter')
    await connect(device)
    await checkTransfer(device)
    await tap('map','next','next','accept')
    await visible('#mission.battle')
    await hold({aim:1})
    await page.waitForTimeout(170)
    assert.equal(await prompt.count(),0)
    await hold()
    await key('b')
    assert.ok(await at('#mission').isHidden())
    await frames(3)
  }
})
