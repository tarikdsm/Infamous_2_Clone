import { CanvasTexture, SRGBColorSpace } from 'three'
import { strips } from './fronds.ts'
import { TAU } from './geometry.ts'
import { randomStream } from './layout.ts'

/** Four original cutouts. The two palm cells divide into the same strips as
 * the close mesh. The other pair depicts foliage with and without flowers. */
export function leafAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')!
  const rng = randomStream(1179)

  function blade(x: number, y: number, length: number, width: number, angle: number,
    curve: number, color: string, veins = false) {
    c.save()
    c.translate(x,y)
    c.rotate(angle)
    c.fillStyle = color
    c.beginPath()
    c.moveTo(0,0)
    c.bezierCurveTo(length*.18,curve-width*.64,length*.73,curve-width*.57,length,0)
    c.bezierCurveTo(length*.71,curve+width*.66,length*.18,curve+width*.56,0,0)
    c.fill()
    // Two faces of the lamina meet at a bright vein.
    c.fillStyle = '#18381c35'
    c.beginPath()
    c.moveTo(0,0)
    c.bezierCurveTo(length*.22,curve,length*.77,curve,length,0)
    c.bezierCurveTo(length*.71,curve+width*.66,length*.18,curve+width*.56,0,0)
    c.fill()
    c.lineWidth = veins ? 1.65 : 1.2
    c.strokeStyle = '#f4ffb982'
    c.beginPath()
    c.moveTo(0,0)
    c.bezierCurveTo(length*.22,curve,length*.69,curve,length*.94,0)
    c.stroke()
    if (veins) {
      c.strokeStyle = '#fff4b747'
      c.lineWidth = .82
      for (let i = 0; i < 7; i++) {
        const u = .17 + i * .083, v = 3 * curve * u * (1-u)
        c.beginPath()
        c.moveTo(length*u,v)
        c.lineTo(length*(u+.095),v-width*.29)
        c.stroke()
      }
    }
    c.restore()
  }

  function palm(old: boolean) {
    const shades = old ? ['#6a8049','#737f42','#829044','#a19851','#839347','#788b4e'] :
      ['#587c44','#618c59','#7c9c45','#6b9359','#98ac5b','#708f49']
    const step = 512 / strips
    for (const side of [-1,1]) {
      for (let i = 0; i < strips; i++) {
        for (let j = 0; j < 4; j++) {
          const y = step * (i + .136 + .24*j)
          const torn = rng() < .115
          const size = (198 + rng()*56) * (torn ? .63 : 1)
          const w = j === 1 ? 14 + rng()*8 : 10 + rng()*5
          const shade = old && torn ? '#bf9145' : shades[Math.floor(rng()*shades.length)]
          blade(255 + side*2,y,size,w,(side > 0 ? 0 : Math.PI) + (rng()-.5)*.032,
            (rng()-.5)*10.2,shade,true)
        }
      }
    }
    const shade = c.createLinearGradient(0,0,0,512)
    shade.addColorStop(0,'#082d17cc')
    shade.addColorStop(.39,'#16231114')
    shade.addColorStop(1,old?'#eba53646':'#eef17627')
    c.globalCompositeOperation = 'source-atop'
    c.fillStyle = shade
    c.fillRect(0,0,512,512)
    c.globalCompositeOperation = 'source-over'
    const rib = c.createLinearGradient(249,0,263,0)
    rib.addColorStop(0,'#435d24')
    rib.addColorStop(.43,'#d6d069')
    rib.addColorStop(.68,'#a4b453')
    rib.addColorStop(1,'#4d6c2b')
    c.fillStyle = rib
    c.fillRect(249,0,14,512)
    if (!old) {
      c.fillStyle = '#63452d'
      c.fillRect(0,0,11,11)
    }
  }

  function spray(flowers: boolean) {
    const shades = ['#30613e','#5c823e','#41905b','#719c44','#90b657','#aec253']
    const blossoms = ['#f59a24','#ffc32d','#ffdf52','#ffed8c']
    for (let i = 0; i < 15; i++) {
      const side = i%2 === 0 ? 1 : -1, t = i/14
      const x = side * (194 - 172*t + rng()*19)
      const y = 168 + 281*t + rng()*17
      c.strokeStyle = '#62472d'
      c.lineWidth = 5.6
      c.beginPath()
      c.moveTo(256,0)
      c.quadraticCurveTo(256, y*.46, 256+x, y)
      c.stroke()
      for (let j = 1; j <= 10; j++) {
        const u = .1 + j*.088, px = 256+x*u*u, py = y*u
        const angle = Math.atan2(y,2*x*u)
        for (let k = -1; k <= 1; k++) {
          const size = 24 + rng()*35
          const a = angle + k*(.73+rng()*.67)
          blade(px,py,size,size*(.37 + rng()*.19),a,rng()*6-3,
            shades[Math.min(5,Math.floor(2.1*u+4*rng()))])
        }
      }
    }
    if (!flowers) return
    for (let i = 0; i < 14; i++) {
      const center = 256 + Math.cos(i * 2.39996) * (105 + rng()*91)
      const h = 153 + rng() * (312 - Math.abs(center - 256) * .43)
      for (let j = 0; j < 17; j++) {
        const a = j*2.4, r = Math.sqrt(rng())*45
        const x = center + r*Math.cos(a), y = h + r*Math.sin(a)
        const size = 4 + rng()*4
        c.fillStyle = blossoms[Math.floor(rng()*4)]
        for (let k = 0; k < 5; k++) {
          const b = k*TAU/5+a
          c.beginPath()
          c.ellipse(x+Math.cos(b)*size*.77,y+Math.sin(b)*size*.77,size,size*.52,b,0,TAU)
          c.fill()
        }
        c.fillStyle = '#b96213'
        c.beginPath()
        c.arc(x,y,2.3,0,TAU)
        c.fill()
      }
    }
  }

  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate((i%2 + .012)*512,(Math.floor(i/2) + .012)*512)
    c.scale(.976,.976)
    c.beginPath()
    c.rect(0,0,512,512)
    c.clip()
    if (i < 2) palm(i === 1)
    else spray(i === 3)
    c.restore()
  }
  const map = new CanvasTexture(canvas)
  map.name = 'Porto Âmbar · folhas e flores'
  map.flipY = false
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}
