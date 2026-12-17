import { CanvasTexture, SRGBColorSpace } from 'three'
import { TAU, Tile } from './geometry.ts'
import { randomStream } from './layout.ts'
import { paintDistrict } from './district.ts'

const cell = 256, size = cell * 8
export const margin = 4
export const rows = Math.ceil((Tile.Rosette+1)/8)

/** Draw at local 256px scale. All motifs are authored here, including the clock,
 * shop fronts, signage, weathering, cable sheathing and botanical cutouts. */
export function makeAtlas() {
  const bitmap = document.createElement('canvas')
  bitmap.width = size
  bitmap.height = cell*rows
  const c = bitmap.getContext('2d')!
  const random = randomStream(1742)
  const cream = '#fae9c5', steel = '#274051', gold = '#f8ad34'
  function rect(color: string | CanvasGradient, x = 0, y = 0, w = cell, h = cell) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function round(color: string, x: number, y: number, r: number) {
    c.beginPath()
    c.arc(x, y, r, 0, TAU)
    c.fillStyle = color
    c.fill()
  }
  function stroke(color: string, width: number, x: number, y: number, u: number, v: number) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
  }
  function text(label: string, color: string, x: number, y: number, pixels: number, width = 222) {
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 ' + pixels + 'px Arial, sans-serif'
    c.fillText(label, x, y, width)
  }
  function gradient(a: string, b: string, edge = 0, length = cell) {
    const g = c.createLinearGradient(0, edge, 0, edge + length)
    g.addColorStop(0, a)
    g.addColorStop(1, b)
    return g
  }
  function spots(count: number, color: string, maxW: number, maxH: number) {
    for (let i = 0; i < count; i++) {
      rect(color, random() * 256, random() * 256, 0.7 + random() * maxW, 0.5 + random() * maxH)
    }
  }
  function paint(tile: Tile, base: string | null, draw: () => void) {
    c.save()
    const scale = (cell - margin * 2) / cell
    const x = tile % 8 * cell, y = Math.floor(tile / 8) * cell
    c.translate(x + margin, y + margin)
    c.scale(scale, scale)
    c.beginPath()
    c.rect(0, 0, 256, 256)
    c.clip()
    if (base) rect(base)
    draw()
    c.restore()
    // Extrude edge pixels into the gutter for oblique texture filtering.
    for (let i = 0; i < 2; i++) {
      const a = i ? cell - margin : 0
      const b = i ? a - 1 : margin
      c.drawImage(bitmap, x + b, y, 1, cell, x + a, y, margin, cell)
      c.drawImage(bitmap, x, y + b, cell, 1, x, y + a, cell, margin)
    }
  }

  paint(Tile.Plain, '#fff', () => {})
  paint(Tile.Stucco, '#efeee9', () => {
    spots(120, '#60453516', 5, 25)
    spots(1200, '#44342a11', 4, 3)
    spots(600, '#ffffff55', 3, 4)
  })
  paint(Tile.Asphalt, '#d8d8d8', () => {
    spots(9000, '#20233019', 1, 1)
    spots(5200, '#ffffff55', 1.3, 1)
    spots(120, '#271b1716', 1.3, 37)
    for (let i = 0; i < 9; i++) {
      let x = 256 * random(), y = 256 * random()
      for (let j = 0; j < 15; j++) {
        const X = x + random() * 18 - 9, Y = y + random() * 10 - 3
        stroke('#16161a38', 0.9, x, y, X, Y)
        x = X
        y = Y
      }
    }
  })
  function pavement(rows: number, cols: number) {
    const dx = 256 / cols, dy = 256 / rows
    for (let row = 0; row < rows; row++) for (let col = -1; col < cols; col++) {
      const x = (col + (row % 2) / 2) * dx, y = row * dy
      rect('#fff', x + 1, y + 1, dx - 1, dy - 1)
      const v = Math.round(random() * 42 + 200)
      rect('rgb(' + v + ',' + v + ',' + (v - 3) + ')', x + 1, y + 1.8, dx - 1.5, dy - 2)
    }
    spots(1700, '#4a392e1c', 2, 2)
  }
  paint(Tile.Slab, '#56504a', () => pavement(4, 4))
  paint(Tile.Cobble, '#403e3b', () => pavement(24, 12))
  paint(Tile.Terrace, '#d5d5d0', () => {
    for (let i = 0; i < 4; i++) {
      rect('#766b5d', 64 * i, 0, 1.5, 256)
      rect('#eee', 64 * i + 1.5, 0, 1, 256)
    }
    for (let i = 0; i < 15; i++) round('#5339280c', 256 * random(), 256 * random(), 6 + 20 * random())
    spots(2700, '#14141417', 3, 2)
    spots(2800, '#ffffff44', 1, 1)
    spots(280, '#47483d21', 1, 13)
    spots(120, '#44383024', 2, 4)
  })
  paint(Tile.Grate, '#565c61', () => {
    for (let i = 0; i < 256; i += 12) rect('#13242a', 10, i, 236, 7)
    for (let i = 0; i < 256; i += 42) rect('#75817a', i, 0, 4, 256)
  })
  paint(Tile.Ceramic, '#fffbe0', () => {
    for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) {
      rect('#2f6e88', x + 1, y + 1, 30, 30)
      for (let j = 0; j < 4; j++) round('#efe0bf', x + 16 + 8 * Math.cos(j * TAU / 4), y + 16 + 8 * Math.sin(j * TAU / 4), 6)
      round('#2f6e88', x + 16, y + 16, 5)
    }
  })

  function windowPane(x: number, y: number, w: number, h: number, bars: number, horizontal: number) {
    rect('#141c23', x - 2, y - 3, w + 4, h + 6)
    const glint = random() < 0.18
    rect(gradient(glint ? '#a15d36' : '#487085', glint ? '#ffdc97' : '#0d2632', y, h), x, y, w, h)
    rect('#15131177', x, y, w, h * 0.12)
    rect('#fff5cb30', x + 1, y + 1, w * 0.09, h - 2)
    rect('#090e1d45', x + w * 0.62, y, w * 0.38, h)
    rect('#f4e3ac40', x, y + h * 0.82, w, h * 0.03)
    for (let i = 1; i <= bars; i++) rect('#b2a78a', x + i * w / (bars + 1) - 1.5, y, 3, h)
    for (let i = 1; i <= horizontal; i++) rect('#c3b499', x, y + i * h / (horizontal + 1) - 1.5, w, 3)
  }

  // Green is replaced by a per-façade pigment in the material.
  for (let tile = Tile.Sash; tile <= Tile.Arcade; tile++) paint(tile, '#00ff00', () => {
    if (tile === Tile.Modern || tile === Tile.Curtain || tile === Tile.Hotel) {
      const glazed = tile === Tile.Curtain
      const gap = glazed ? 5 : 17, top = glazed ? 4 : 42, h = glazed ? 246 : 154
      rect('#404443', gap - 3, top - 4, 262 - gap * 2, h + 8)
      for (let j = 0; j < 3; j++) windowPane(gap + (256 - 2 * gap) / 3 * j + 2, top,
        (256 - 2 * gap) / 3 - 4, h, 0, 1)
      if (!glazed) {
        rect('#0009', gap - 7, top - 4, 270 - gap * 2, 19)
        rect(cream, gap - 8, top + h + 3, 272 - gap * 2, 7)
        rect('#0004', gap - 8, top + h + 10, 272 - gap * 2, 5)
      }
      if (tile === Tile.Hotel) {
        rect('#12202d9e', 8, 133, 240, 66)
        rect('#303c42', 4, 127, 248, 6)
        for (let x = 8; x < 256; x += 16) rect('#8a8776', x, 132, 2, 66)
      }
    } else if (tile === Tile.Iron) {
      rect('#afb397', 6, 29, 244, 195)
      for (let i = 0; i < 4; i++) windowPane(10 + 60 * i, 34, 56, 185, 1, 4)
      rect('#233336', 1, 0, 6, 256)
      rect('#243738', 0, 222, 256, 7)
    } else {
      const arch = tile === Tile.Arch || tile === Tile.Arcade
      const wide = tile === Tile.Arcade, w = wide ? 191 : 108
      const x = (256 - w) / 2, top = arch ? 91 : 49, bottom = wide ? 256 : 214
      rect('#0004', x - 9, top + 8, w + 32, bottom - top + 10)
      rect(cream, x - 9, top - 8, w + 18, bottom - top + 14)
      if (arch) {
        c.save()
        c.beginPath()
        c.rect(0, 0, 256, top)
        c.clip()
        round(cream, 128, top, w / 2 + 9)
        round('#354759', 128, top, w / 2 - 2)
        for (let i = 1; i < 8; i++) {
          const a = i / 16 * TAU
          stroke('#ceb58a', 2.4, 128, top, 128 + (w / 2) * Math.cos(a), top - (w / 2) * Math.sin(a))
        }
        c.restore()
        rect('#debf93', x - 16, top - 2, w + 32, 9)
        rect(cream, 118, top - w / 2 - 16, 20, 20)
      } else {
        rect('#554635', x - 17, 31, w + 34, 9)
        rect(cream, x - 20, 26, w + 40, 8)
      }
      windowPane(x + 4, top + 8, w - 8, bottom - top - 10, wide ? 3 : 1, 2)
      if (tile === Tile.Shutters || tile === Tile.Arch) for (const x0 of [16, 190]) {
        rect('#172d31', x0, top + 3, 50, bottom - top)
        rect('#28756d', x0 + 3, top + 5, 44, bottom - top - 7)
        for (let y = top + 9; y < bottom - 3; y += 7) rect('#0e3e40', x0 + 6, y, 38, 4)
      }
      if (!wide) {
        rect('#0006', x - 15, bottom + 9, w + 36, 9)
        rect(cream, x - 18, bottom + 4, w + 36, 9)
        if (tile === Tile.Sash) {
          rect('#242f35', x - 12, bottom - 60, w + 24, 6)
          for (let r = x - 9; r <= x + w + 10; r += 10) rect('#223238', r, bottom - 55, 3, 60)
        }
      }
    }
    rect(gradient('#1d121143', '#24171000', 0, 22), 0, 0, 256, 22)
    spots(190, '#33332217', 3, 11)
  })
  paint(Tile.Brick, '#a78b72', () => {
    for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) {
      rect(['#c67958', '#974f3b', '#a05a40', '#be6841'][Math.floor(random() * 4)],
        (x + y % 2 / 2) * 32, y * 16, 30.5, 14.6)
    }
    spots(750, '#47332840', 4, 3)
  })
  paint(Tile.Louvre, '#373534', () => {
    for (let i = 0; i < 32; i++) rect(gradient('#fbf9f0', '#63635f', i * 8, 7), 0, i * 8, 256, 7)
  })
  paint(Tile.Windows, '#193039', () => {
    for (let i = 0; i < 3; i++) windowPane(3 + i * 85, 2, 79, 250, 0, 0)
    rect('#b8aa89', 0, 50, 256, 4)
    rect('#09182377', 0, 198, 256, 58)
  })
  paint(Tile.Gate, steel, () => {
    for (let i = 0; i < 24; i++) rect('#7a8584', 5, i * 11, 246, 9)
    rect('#dacfaf', 12, 100, 232, 11)
    text('GARAGEM', '#162b3e', 128, 155, 34)
  })
  paint(Tile.Glass, '#20303c', () => windowPane(3, 3, 250, 250, 0, 0))
  paint(Tile.Shop, '#29363f', () => {
    rect(gradient('#79442a','#162a2f'),6,6,244,245)
    for(const x of [10,72,142,205]) {
      stroke('#241c1a',2,x+12,0,x+12,31)
      round('#ffbe5c',x+12,33,7)
      rect('#edd399',x+7,32,10,5)
    }
    for(const y of [93,130,173,212]) {
      rect('#583829',7,y,238,10)
      rect('#cf9257',7,y,238,3)
      for(let i=0;i<21;i++) {
        const col = ['#8c462f','#ebbc6d','#887958','#bbb699','#678681'][Math.floor(random()*5)]
        const h = random()*12 + 10
        rect(col,10+i*11,y-h,8,h)
        rect('#b4aa8c',10+i*11,y-h+4,8,3)
      }
    }
    rect('#3872904a',10,2,236,246)
    for(const x of [5,85,168,248]){
      rect('#242b31',x-2,0,7,256)
      rect('#fee3a6',x-3,0,1,256)
      rect('#ccedf527',x+3,0,6,256)
    }
    for(const y of [5,53,228]) rect('#2a3436',0,y,256,6)
    rect('#29363f',0,231,256,25)
    rect('#ae4636',94,113,66,28)
    text('ABERTO',cream,127,127,17,62)
  })
  paint(Tile.Wood,'#3a2218',() => {
    for(let i=0;i<12;i++) {
      const x=i*21.333
      rect(i%2?'#b2855c':'#a16b43',x,0,20,256)
      rect('#e4b47f',x,0,1,256)
      for(let j=0;j<13;j++)rect('#381e141f',x+random()*19,random()*234,1,20+random()*89)
    }
    spots(430,'#33241c22',2,6)
  })
  paint(Tile.Clock, '#ede4cc', () => {
    for (const [r, col] of [[127, steel], [119, '#a3723e'], [114, '#ffe7b2'], [108, '#232f36'], [106, cream]] as const)
      round(col, 128, 128, r)
    for (let j = 0; j < 60; j++) {
      const a = TAU * j / 60, u = Math.cos(a), v = Math.sin(a), t = j % 5 ? 95 : 79
      stroke(steel, j % 5 ? 2 : 6, 128 + t * u, 128 + t * v, 128 + 103 * u, 128 + 103 * v)
    }
    stroke(steel, 11, 128, 128, 179, 146)
    stroke(steel, 7, 128, 128, 70, 61)
    round(steel, 128, 128, 10)
    round(gold, 128, 128, 6)
  })
  paint(Tile.Tiles, '#554339', () => {
    for (let j = 0; j < 8; j++) {
      const x = j * 32
      const g = c.createLinearGradient(x, 0, x + 32, 0)
      g.addColorStop(0, '#673b2e')
      g.addColorStop(0.25, '#f49f68')
      g.addColorStop(0.6, '#bc5836')
      g.addColorStop(1, '#773f31')
      rect(g, x, 0, 31, 256)
    }
    for (let y = 0; y < 256; y += 64) rect('#0004', 0, y, 256, 2)
  })
  paint(Tile.Fence, null, () => {
    for (let j = -256; j < 512; j += 32) {
      stroke('#bcb6a4', 2, j, 0, j + 256, 256)
      stroke('#bcb6a4', 2, j, 0, j - 256, 256)
    }
  })

  const signs = [
    ['GRÁFICA ESTRELA', cream, '#bb4932'], ['MERCADO DA MARÉ', cream, '#19545b'],
    ['PORTO ÂMBAR', steel, gold], ['PADARIA SOL', cream, '#aa4929'],
    ['CAFÉ DA ESQUINA', '#313434', '#f6c15e'], ['DROGARIA AZUL', cream, '#1c6383'],
    ['OFICINA  02', steel, '#f1dfb8'], ['HOTEL AURORA', '#fae9ab', '#275d62']
  ]
  signs.forEach(([label, fg, bg], i) => paint(Tile.Print + i, bg, () => {
    rect(fg, 5, 19, 246, 218)
    rect(bg, 6, 24, 244, 208)
    text(label, fg, 128, 136, 177, 222)
    spots(130, '#43311e3f', 1, 9)
  }))
  paint(Tile.Warning, '#262c32', () => {
    for (let j = -256; j < 512; j += 128) stroke(gold, 46, j, 0, j + 128, 256)
    spots(300, '#282a2b66', 2, 5)
  })
  paint(Tile.Route, '#173d43', () => {
    for (let j = 0; j < 3; j++) {
      const y = j * 82 + 8
      stroke('#70fffa', 21, 47, y + 50, 130, y)
      stroke('#70fffa', 21, 126, y, 209, y + 50)
    }
  })
  paint(Tile.Way, '#166664', () => {
    for (const y of [7, 245]) rect(cream, 3, y, 250, 4)
    text('↑   CENTRO', cream, 128, 79, 92)
    text('CAIS   →', cream, 128, 187, 88)
  })
  paint(Tile.Stop, null, () => {
    text('PARE',cream,128,142,242,250)
    c.globalCompositeOperation='destination-out'
    spots(740,'#000',3,4)
  })
  paint(Tile.Number, '#20343d', () => text('04', cream, 128, 140, 215))
  paint(Tile.Stripe, '#fff', () => {
    rect('#fff3d7', 0, 0, 128, 256)
    rect('#be462b', 128, 0, 128, 256)
  })
  paint(Tile.Container, '#798589', () => {
    rect('#c0c7c7', 3, 6, 250, 244)
    for (let x = 7; x < 248; x += 12) {
      rect('#697174', x, 11, 3, 234)
      rect('#fafaf6', x + 3, 11, 1, 234)
    }
    rect('#ece3c7', 14, 30, 114, 61)
    text('AM • 38', '#2a3335', 71, 61, 49, 104)
    spots(180, '#632f2241', 2, 16)
  })
  paint(Tile.Bus, '#13262f', () => text('05   MARÉ', gold, 128, 132, 167))
  paint(Tile.Taxi, '#203743', () => {
    rect('#f4dca7',7,16,242,226)
    rect('#236374',8,19,240,51)
    text('P O R T O',cream,128,44,44)
    text('PA 458',steel,128,157,159)
  })

  paint(Tile.Palm, null, () => {
    for (const sign of [-1, 1]) for (let j = -12; j < 253; j += 3) {
      const length = (74 + 49 * Math.sin(j * Math.PI / 245)) * (0.7 + random() * 0.3)
      const y = 256 - j
      stroke(random() > 0.45 ? '#96b267' : '#659453', 3 + random() * 2, 128, y,
        128 + sign * length, y - 33 - random() * 29)
    }
    stroke('#788e48', 6, 128, 256, 128, 0)
  })
  paint(Tile.Canopy, null, () => {
    for (let i = 0; i < 62; i++) {
      const a = TAU * random(), r = Math.sqrt(random()) * 95
      const x=128+Math.cos(a)*r, y=128+Math.sin(a)*r
      stroke('#4b5632',2.6,128,198,x,y)
      round('#35542c',x,y,11+random()*7)
      for (let j=0;j<52;j++){
        const d=random()*TAU,k=random()*23
        const dx=x+Math.cos(d)*k,dy=y+Math.sin(d)*k
        const shade=dy<y?['#769040','#9eaf52','#8aaf57']:['#446633','#436c32','#678838']
        c.beginPath()
        c.ellipse(dx,dy,2.2+random()*1.8,4.6+random()*4,d,0,TAU)
        c.fillStyle=shade[Math.floor(random()*3)]
        c.fill()
      }
    }
  })
  paint(Tile.Pipe, '#50585c', () => {
    for (let i = 0; i < 17; i++) {
      const y = i*15
      rect('#c1bdb4',0,y,256,14)
      rect('#939186',0,y,256,2)
      rect('#e6dfcb',0,y+2,256,1)
    }
    spots(140, '#221b1d33', 7, 5)
  })
  paint(Tile.Grass, '#76a759', () => spots(5200, '#253c2180', 5, 7))
  paint(Tile.Corrugated, '#4b4c49', () => {
    for (let i = 0; i < 256; i += 11) {
      rect('#b1b7ad', i, 0, 9, 256)
      rect('#ddd', i, 0, 3, 256)
    }
    spots(300, '#78442755', 2, 16)
  })
  paint(Tile.Plaza, '#eddbb5', () => {
    for (let j = -2; j < 8; j++) {
      c.beginPath()
      for (let i = -1; i <= 257; i++) c.lineTo(i, j * 64 + 26 * Math.sin(i * TAU / 128))
      c.lineWidth = 21
      c.strokeStyle = '#59666a'
      c.stroke()
    }
    for (let i = 0; i < 256; i += 5) {
      rect('#3d303642', i, 0, 1, 256)
      rect('#3d303642', 0, i, 256, 1)
    }
    spots(800, '#60483841', 3, 3)
  })
  paint(Tile.Breaker, '#254552', () => {
    rect('#b7ac87', 6, 5, 244, 246)
    rect('#254552', 9, 8, 238, 240)
    for (let y = 24; y < 70; y += 8) rect('#101a23', 32, y, 192, 5)
    rect(gold, 76, 93, 104, 113)
    text('ϟ', '#23282d', 128, 157, 118)
  })
  paint(Tile.Street, steel, () => text('AV. DA MARÉ', cream, 128, 142, 156))
  paint(Tile.DarkRoof, '#828581', () => {
    for (let i = 0; i < 256; i += 64) {
      const y = Math.floor(random() * 230)
      rect('#ffffff23',i,0,60,256)
      rect('#ffffff36',i,y,60,2)
      rect('#222e329e',i,y+1.7,60,1)
      rect('#2e3534',i+60,0,2,256)
      for (let j = 0; j < 256; j += 18) {
        round('#273032',i+61,j,1.45)
        round('#cdc2ad',i+61,j,0.75)
      }
    }
    for (let i = 0; i < 12; i++) round('#3d2a2112',random()*256,random()*256,12+random()*23)
    spots(6000,'#ffffff27',1,1)
    spots(3500,'#0e1d2b1f',2,3)
  })
  paint(Tile.Blueprint, '#adbcbb', () => {
    rect('#25497f',3,3,250,250)
    for(let x=0;x<8;x++) for(let y=0;y<6;y++) {
      const u=5+x*31,v=4+y*41
      rect(gradient('#45658e','#132b58',v,40),u,v,30,40)
      for (let j=0;j<3;j++) rect('#91baed',u+j*10,v,.8,40)
      rect('#6d9ec7',u,v+20,30,0.67)
    }
    rect('#e0e3d5',127,0,2,256)
  })
  paint(Tile.Grid, '#384249', () => {
    for(let j=0;j<12;j++)for(let i=0;i<12;i++) {
      const a=i*21.33, b=j*21.33
      rect('#979b94',a,b,21.33,1.8)
      rect('#6a787f',a,b,2.2,21.33)
      rect('#0c1a23',a+2.4,b+3,16,14)
    }
  })
  paint(Tile.Shingle, '#938278', () => {
    for(let j=0;j<8;j++)for(let i=0;i<4;i++) {
      const a = i*64, b = j*32
      rect(gradient('#a04024','#e79354',b,32),a,b,64,31)
      rect('#6f3024',a,b,7,32)
      rect('#ffbb83',a+8,b,3,31)
      rect('#b66744',a+14,b,5,31)
    }
    spots(120,'#46221140',5,12)
    spots(220,'#5c4a3344',12,2)
  })
  paint(Tile.Studio, null, () => {
    c.lineWidth=5
    c.strokeStyle='#f4b855'
    c.beginPath()
    c.arc(128,106,84,0,TAU)
    c.stroke()
    for(let j=0;j<9;j++){
      const a=TAU*j/9
      stroke('#e59825',5,128+44*Math.cos(a),106+44*Math.sin(a),128+76*Math.cos(a),106+76*Math.sin(a))
    }
    c.beginPath()
    for(let j=0;j<10;j++){
      const a=TAU*j/10-Math.PI/2, r=j%2?15:40
      c.lineTo(128+r*Math.cos(a),106+r*Math.sin(a))
    }
    c.fillStyle=cream
    c.fill()
    rect('#17414c',16,171,224,49)
    text('ESTRELA',cream,128,197,43)
    text('O F I C I N A    G R Á F I C A','#183441',128,237,17)
    c.globalCompositeOperation='destination-out'
    spots(420,'#000',2,3)
  })
  paint(Tile.Letter, null, () => {
    text('ÁREA TÉCNICA','#f7c557',128,72,108)
    text('CUIDADO',cream,128,172,82)
    for(const y of [9,228]) rect('#f6ca50',10,y,236,6)
    c.globalCompositeOperation='destination-out'
    spots(610,'#000',2,9)
  })
  paint(Tile.Ladder, null, () => {
    for (const x of [6,235]) rect('#464440',x,0,18,256)
    for (let j=0;j<5;j++) {
      rect('#181c20',11,j*51,232,9)
      rect('#ccbeb1',11,j*51,232,5)
    }
  })
  paint(Tile.Flag, '#f4d897', () => {
    for (let x=0;x<256;x+=32) rect('#a43b2d',x,0,15,256)
    rect('#132737',0,16,256,42)
    rect('#17474f',0,202,256,30)
    spots(120,'#31222642',4,9)
  })
  paint(Tile.Luminaire, '#fff', () => {})
  paint(Tile.Walk, '#dca94a', () => {
    for (let x = 0; x < 256; x+=32) for(let y=0;y<256;y+=32) {
      round('#805f37',x+16,y+18,10)
      round('#f3ba54',x+16,y+15,10)
    }
    spots(1250,'#302a2031',2,2)
  })
  paint(Tile.Marble, '#d0c6ab', () => {
    for(let x=0;x<256;x+=32) {
      rect('#9b917e',x,0,3,256)
      rect('#f7e8cb',x+3,0,1.5,256)
    }
    spots(380,'#6d4a2f37',3,32)
  })
  paint(Tile.Graffiti, '#193a45', () => {
    round('#f5b746',128,109,86)
    for (let j=0; j<25; j++) {
      const t = j * TAU / 25
      stroke('#20262d',1.75,128+71*Math.cos(t),109+71*Math.sin(t),128+87*Math.cos(t),109+87*Math.sin(t))
    }
    for(let j=0; j<8;j++) {
      c.beginPath()
      for(let i=-2;i<258;i++) c.lineTo(i,118+j*19+16*Math.sin(i*.031+j*.44))
      c.lineWidth=23
      c.strokeStyle=['#7dccbc','#2e7477','#1d525e','#143d4c'][j%4]
      c.stroke()
    }
    text('MARÉ',cream,128,115,72)
    spots(1100,'#543a2523',3,9)
  })
  paint(Tile.Cable, '#1b2933', () => {
    for (let i = -256; i < 512; i += 32) {
      stroke('#53636c', 15, i, 0, i + 256, 256)
      stroke('#2c3c42', 10, i + 10, 0, i + 266, 256)
    }
  })

  paintDistrict({ c,paint,rect,round,stroke,text,gradient,spots })
  const atlas = new CanvasTexture(bitmap)
  atlas.colorSpace = SRGBColorSpace
  atlas.anisotropy = 4
  atlas.name = 'Estampas de Porto Âmbar'
  return atlas
}
