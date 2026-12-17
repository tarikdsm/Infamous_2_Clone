import assert from 'node:assert/strict'
import { scenario } from './qa-play.mjs'

// Public build, default sensitivity. Replay a known movement in CSS pixels so
// that a headless window can exercise an exact aim without an OS mouse.
await scenario('qa-current',5259,async ({
  page, at, visible, screen, text, check, shot, frames, key, connect, tap, click, mapRow
}) => {
  const location=async name=>{
    await screen('play')
    await check('#location',new RegExp(name))
    assert.ok(await at('#mission').isHidden())
    assert.ok(await at('#loss').isHidden())
  }
  const look=async (dx,dy)=>{
    await at('#view').dispatchEvent('mousemove',{movementX:dx,movementY:dy})
    await frames(3)
  }
  const aim=async ()=>{
    await page.mouse.down({button:'right'})
    await visible('#reticle.focus.source')
    await check('#hint',/Sobrecarregar/)
  }
  const shoot=async ()=>{
    await page.mouse.down()
    await at('#hint').filter({hasText:/recuperação/}).waitFor()
    await page.mouse.up()
    await page.mouse.up({button:'right'})
  }
  const sensitivity=.00235
  const horizontal=Math.hypot(6.2,3.4)
  const yaw=Math.atan2(-6.2,3.4)-Math.asin(.73/horizontal)
  const pitch=Math.atan2(-.56,Math.sqrt(horizontal**2-.73**2))
  const x=Math.round(yaw/sensitivity), y=Math.round((-.156-pitch)/sensitivity)
  await click('play')
  await location('Gráfica Estrela')
  await page.waitForFunction(()=>document.pointerLockElement?.id==='view')
  await look(x,y)
  await aim()
  await shot('01-caixa')
  await shoot()
  await shot('02-rede')
  const remaining=await page.evaluate(()=>new DOMMatrix(document.querySelector('#charge').style.transform).a)
  assert.ok(remaining>=.90 && remaining<.97)
  assert.equal(await at('.unit:not([hidden])').count(),0)
  await aim()
  await page.mouse.up({button:'right'})
  await frames(5)
  console.log('OK • caixa da Gráfica, disparo sem inimigos, indicação de recarga e recuperação')

  await key('m','Enter')
  await location('Gráfica Estrela')
  const summoned=Math.round((yaw+.93)/sensitivity)
  await look(summoned,0)
  await key('b')
  await visible('.unit:not([hidden]) >> nth=0')
  await look(x-summoned,y)
  await aim()
  await shoot()
  await visible('#combo')
  await check('#combo',/×2/)
  await shot('03-dupla')
  // The second unit may be outside the field of view. Keep the combo
  // check above, plus the last damage value painted on the visible unit.
  assert.ok(await at('.points').filter({hasText:'32'}).count()>=1)
  const hunter=at('.unit').filter({hasText:/Rastreador/}).first()
  const hp=await hunter.evaluate(u=>Number.parseFloat(u.style.getPropertyValue('--hp')))
  assert.ok(Math.abs(hp-100*34/66)<.01)
  await key('b')
  assert.ok(await at('#mission').isHidden())
  console.log('OK • descarga simultânea em dois alvos no treino livre')

  await key('m')
  await mapRow('Ponte das Velas').click()
  await location('Ponte das Velas')
  await shot('04-ponte')
  await key('p')
  await click('explore')
  await click('markReturn')
  await check('#description',/Ponte das Velas/)
  await key('Escape','Escape')
  await key('m','g')
  const chart=at('.cartography canvas')
  const box=await chart.boundingBox()
  await chart.click({position:{x:box.width*(.5-220/564),y:box.height*(.5-38/564)}})
  await check('#landing',/Ponte das Velas.*7,8 m/)
  await shot('05-passarela')
  await key('Enter')
  await location('Ponte das Velas')
  await connect('ps')
  await tap('down')
  await check('#notice',/Ponto de retorno/)
  await location('Ponte das Velas')
  await shot('06-retorno')
  console.log('OK • chegada pela lista e pelo cursor, retorno com controle à ponte, '+await text('#location'))
})
