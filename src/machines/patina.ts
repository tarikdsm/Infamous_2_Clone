import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'

/** A tile of paint grain, salt spray and fine parallel scrapes. Shared by the entire fleet. */
export function paintFinish() {
  const size = 256
  const pixels = new Uint8Array(size * size * 4)
  let seed = 71137
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function tint(x: number, y: number, gray: number) {
    const i = 4 * ((Math.floor(x) & 255) + size * (Math.floor(y) & 255))
    pixels[i] = pixels[i + 1] = pixels[i + 2] = Math.min(255, gray)
    pixels[i + 3] = 255
  }

  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    tint(x, y, 210 + 32 * random() + (x % 3) * 3 + 12 * Math.sin(0.15 * x + Math.sin(y * 0.033)))
  }
  for (let i = 0; i < 130; i++) {
    const x = size * random(), y = size * random()
    for (let j = 0; j < 25; j++) {
      const spread = 0.3 + j * 0.46
      tint(x + (random() - 0.5) * spread, y + (random() - 0.5) * spread, 120 + 96 * random())
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = size * random(), y = size * random()
    const angle = (0.6 + random() * 0.72) * (i % 2 ? 1 : -1)
    const reach = 9 + 25 * random()
    for (let line = 1; line <= 3; line++) {
      const length = reach / line
      for (let j = 0; j < length; j++) {
        if (random() < 0.2) continue
        const u = x + Math.cos(angle) * j + line * 2.6
        const v = y + Math.sin(angle) * j + line
        tint(u + 1, v, 255)
        tint(u, v, 50 + random() * 120 + 32 * (line - 1))
      }
    }
  }
  const map = new DataTexture(pixels, size, size)
  map.wrapS = map.wrapT = RepeatWrapping
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
