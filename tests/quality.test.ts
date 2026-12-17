import assert from 'node:assert/strict'
import test from 'node:test'
import { Graphics, adapterLabel, autoQuality } from '../src/render/index.ts'

test('auto quality covers both GPUs of a hybrid laptop and software rendering',()=>{
  assert.equal(autoQuality('ANGLE (Intel, Intel(R) UHD Graphics (0x00009A60) Direct3D11)'), 'low')
  assert.equal(autoQuality('ANGLE (NVIDIA, GeForce RTX 3070 Laptop Direct3D11)'), 'ultra')
  assert.equal(autoQuality('NVIDIA GeForce RTX 3050'), 'high')
  assert.equal(autoQuality('NVIDIA GeForce RTX 4080 SUPER'), 'ultra')
  assert.equal(autoQuality('AMD Radeon RX 7800 XT'), 'ultra')
  assert.equal(autoQuality('ANGLE (Intel, Intel(R) Iris Xe Graphics Direct3D11)'), 'medium')
  assert.equal(autoQuality('ANGLE (Google, Vulkan SwiftShader Device)'), 'low')
  assert.equal(autoQuality('Intel(R) Arc(TM) A770 Graphics'), 'high')
  assert.equal(autoQuality('Apple M1 Max'), 'high')
})

test('device name shows the active GPU and hides ANGLE driver details',()=>{
  assert.equal(adapterLabel('ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Laptop GPU (0x000024DD) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'GeForce RTX 3070')
  assert.equal(adapterLabel('ANGLE (Intel, Intel(R) UHD Graphics (0x00009A60) Direct3D11)'), 'Intel UHD Graphics')
  assert.equal(adapterLabel('WebGL 2'), 'WebGL 2')
  assert.equal(adapterLabel('ANGLE (Google, Vulkan SwiftShader Device)'), 'Renderização por software')
})

// Exercise the real cadence filter without making a WebGL context.
function cadence(){
  const reset={sinceResize:0,samples:0,slowFrames:0,avg:16}
  const gfx=Object.assign(Object.create(Graphics.prototype),{
    ...reset,scale:1,quality:'ultra',settings:{dynamic:true},
    resize(){Object.assign(this,reset)},
  })
  return {gfx,run(count:number,dt:number){for(let i=0;i<count;i++)gfx.sample(dt)}}
}
test('uma interrupção longa não simula quadros pesados nem acelera a recuperação da resolução',()=>{
  const {gfx,run}=cadence()
  run(90,1/60)
  const elapsed=gfx.sinceResize,count=gfx.samples,avg=gfx.avg
  run(80,.212)
  run(90,.0004)
  assert.equal(gfx.sinceResize,elapsed)
  assert.equal(gfx.samples,count)
  assert.equal(gfx.avg,avg)
  for(let i=0;i<12;i++){run(59,1/60);run(1,.042)}
  assert.equal(gfx.scale,1)
})
test('Ultra preserva a resolução fixa, limita a redução sustentada e volta ao tamanho original',()=>{
  const {gfx,run}=cadence()
  gfx.settings.dynamic=false
  run(400,.04)
  assert.equal(gfx.scale,1)
  gfx.settings.dynamic=true
  for(let i=0;i<250 && gfx.scale>.78;i++)run(1,.04)
  assert.equal(gfx.scale,.78)
  run(60*6,1/60)
  assert.equal(gfx.scale,.78)
  run(60*60,1/60)
  assert.equal(gfx.scale,1)
  assert.equal(gfx.quality,'ultra')
})
