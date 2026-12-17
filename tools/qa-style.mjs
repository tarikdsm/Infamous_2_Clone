import assert from 'node:assert/strict'
import { scenario } from './qa-play.mjs'

// No game internals. The same loop works against a local server, the
// published page and an offline HTML file, including the reloads.
await scenario('qa-style',5257,async ({
  page, at, check, key, screen, visible, shot, connect, hold, tap, ready, frames, click,
})=>{
  const reload=async()=>{
    await page.reload({waitUntil:'domcontentloaded'})
    await ready()
  }
  const chosen=pattern=>check('.suit.current',pattern)
  await click('gear')
  await chosen(/Âmbar/)
  await key('ArrowDown','e','ArrowDown','e')
  await check('.chosen',/Cabeça/)
  await chosen(/Capuz/)
  for(const item of ['Capuz','Tranças','Lenço','Visor']){
    await chosen(new RegExp(item))
    await page.waitForTimeout(410)
    await shot('01-'+item)
    if(item!=='Visor')await key('ArrowDown')
  }
  await key('e')
  await check('.chosen',/Rosto/)
  for(const [i,label] of ['Máscara','Sem máscara','Respirador'].entries()){
    if(i)await key('ArrowDown')
    await chosen(new RegExp(label))
    await page.waitForTimeout(468)
    await shot('01-rosto-'+i)
  }
  await key('ArrowUp','f','Enter')
  await screen('home')
  await reload()
  await click('gear')
  await chosen(/Maré/)
  await key('e')
  await chosen(/Rastro/)
  await key('e')
  await chosen(/Visor/)
  await key('ArrowUp','e')
  await chosen(/Sem máscara/)
  await key('ArrowDown','Escape')
  await click('gear')
  await key('q')
  await chosen(/Sem máscara/)
  await key('q')
  await chosen(/Visor/)
  await key('Escape')
  console.log('OK • quatro penteados, três acabamentos de rosto, cor, estampa e persistência após aplicar e cancelar')

  for(const [i,device] of ['keys','ps','xbox'].entries()){
    if(i) {
      await reload()
      await connect(device)
      await click('gear')
      await tap('previous')
      await check('.chosen',/Rosto/)
      await chosen(i===1?/Sem máscara/:/Respirador/)
      await tap(i===1?'down':'up')
      await chosen(i===1?/Respirador/:/Sem máscara/)
      await tap('previous')
      await check('.chosen',/Cabeça/)
      await tap('up')
      await chosen(i===1?/Lenço/:/Tranças/)
      await hold({},[0,0,.89,0])
      await frames(14)
      await hold()
      await tap('accept')
    }
    await screen('home')
    await click('play')
    await screen('play')
    await key('m','g')
    const chart=at('.cartography canvas')
    const bounds=await chart.boundingBox()
    await chart.click({position:{x:bounds.width*(.5-4.5/564),y:bounds.height*(.5+66/564)}})
    await check('#landing',/Rua/)
    await key('Enter')
    await screen('play')
    await frames(3)
    if(i)await hold({sprint:1},[-1,0,0,0])
    else {
      await page.keyboard.down('Shift')
      await page.keyboard.down('a')
    }
    await at('#hint').filter({hasText:/Subir/}).waitFor()
    // Above the strip of awnings, below the roof lip.
    await page.waitForTimeout(595)
    if(i)await hold({back:1},[0,-1,0,0])
    else {
      await page.keyboard.up('a')
      await page.keyboard.down('w')
      await page.keyboard.press('q')
    }
    await at('#hint').filter({hasText:/Saltar da parede/}).waitFor()
    await check('#hint',i===0?/Espaço/:i===1?/✕/:/A/)
    await page.waitForTimeout(150)
    await shot('02-fachada-'+device)
    if(i) {
      await hold({accept:1},[1,0,0,0])
      await hold({},[1,0,0,0])
    }else{
      await page.keyboard.up('w')
      await page.keyboard.down('d')
      await page.keyboard.press('Space')
    }
    await at('#hint').filter({hasText:/Saltar da parede/}).waitFor({state:'hidden'})
    await page.waitForTimeout(235)
    await shot('03-salto-'+device)
    if(i)await hold()
    else {
      await page.keyboard.up('Shift')
      await page.keyboard.up('d')
    }
    await visible('#hud')
    assert.equal(await at('#mission').isHidden(),true)
    console.log('OK •',device,'corrida na parede e salto na fachada leste da Gráfica')
  }
})
