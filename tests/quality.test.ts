import assert from 'node:assert/strict'
import test from 'node:test'
import { adapterLabel, autoQuality } from '../src/render/index.ts'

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
