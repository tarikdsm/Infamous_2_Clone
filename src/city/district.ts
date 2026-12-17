import { TAU, Tile } from './geometry.ts'
import { randomStream } from './layout.ts'

interface Workshop {
  c: CanvasRenderingContext2D
  paint(tile: Tile, base: string | null, draw: () => void): void
  rect(color: string | CanvasGradient, x?: number, y?: number, w?: number, h?: number): void
  round(color: string, x: number, y: number, r: number): void
  stroke(color: string, width: number, x: number, y: number, u: number, v: number): void
  text(label: string, color: string, x: number, y: number, pixels: number, width?: number): void
  gradient(a: string, b: string, edge?: number, length?: number): CanvasGradient
  spots(count: number, color: string, maxW: number, maxH: number): void
}

export function paintDistrict({c,paint,rect,round,stroke,text,gradient,spots}: Workshop) {
  const rng=randomStream(44718)
  const paper='#fff0ca', ink='#142a31', gold='#fcb237', vermilion='#cd5038'
  function ellipse(color: string,x: number,y: number,u: number,v: number,a=0) {
    c.beginPath()
    c.ellipse(x,y,u,v,a,0,TAU)
    c.fillStyle=color
    c.fill()
  }

  function triangle(color: string,x: number,y: number,u: number,v: number,a: number,b: number) {
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(u,v)
    c.lineTo(a,b)
    c.fillStyle=color
    c.fill()
  }
  const designs = [
    ['PAPELARIA ÍRIS','#712c42',paper], ['PEIXARIA DO CAIS','#114869','#c7f6eb'],
    ['FLORES DE LIA','#1b5b48','#ffddcd'], ['SEBO DA ILHA','#803828',paper],
    ['POUSADA SOLAR','#27545d','#ffda67'], ['HOTEL JARDIM','#7b3024','#f6e9ac'],
    ['ED. ATLÂNTICO','#223754',paper], ['CASA NÁUTICA','#f5ce83','#173e4a']
  ]
  for(const [i,[name,bg,fg]] of designs.entries()){
    paint(Tile.Stationers+i,bg,()=>{
      for(const y of [18,229]){
        rect(fg,4,y,248,5)
        rect(fg,4,y+9,248,1)
      }
      text(name,fg,128,134,144,211)
      for(const side of [13,243]){
        rect(gold,side-2,95,4,65)
        rect(fg,side-4,115,8,26)
      }
      spots(143,'#4f211b38',1.3,17)
    })
  }

  const signage=['CAFÉ','PESCADO','DA FEIRA','PÃES','SAÚDE','FLORES','LIVROS','RECEPÇÃO']
  for(let type=Tile.Coffee;type<=Tile.Lobby;type++) paint(type,ink,()=>{
    const cold=type===Tile.Fish || type===Tile.PharmacyWindow
    rect(gradient(cold?'#276582':'#704330','#1c2528',12,216),4,5,248,244)
    for(let y=4;y<213;y+=27) rect('#0d0f0d33',6,y,244,2)
    for(let i=0;i<3;i++){
      const x=i*79+48,y=rng()*12+24
      const g=c.createRadialGradient(x,y,3,x,y,62)
      g.addColorStop(0,cold?'#caf8ffb6':'#ffb43ecc')
      g.addColorStop(1,'#ba7c3000')
      rect(g,x-61,y-61,122,122)
      stroke(ink,2,x,3,x,y)
      ellipse('#f7fddd',x,y,6,6)
      triangle(ink,x-13,y,x+13,y,x,y-11)
    }
    const shelf=(y: number)=>{
      rect(ink,4,y+6,248,6)
      rect('#bb7446',4,y,248,7)
      rect('#fff2c8',4,y,248,2)
    }
    if(type===Tile.Coffee || type===Tile.Lobby) {
      for(let i=0;i<2;i++){
        const l=16+i*131
        rect('#bb8654',l,60,92,68)
        rect('#142e2d',l+3,63,86,62)
        const menu=type===Tile.Coffee?['COADO','PINGADO','PÃO DE QUEIJO','BOLO DE ROLO']:['CENTRO','PRAIA','PISCINA','CAFÉ']
        text(type===Tile.Coffee?i?'LANCHES':'CAFÉS':i?'LAZER':'PASSEIOS',gold,l+46,75,12,75)
        for(let j=0;j<2;j++)text(menu[2*i+j],paper,l+46,94+13*j,9,73)
      }
      rect(gradient('#c38a47','#66321a',163,55),5,164,246,61)
      for(let x=0;x<248;x+=7)rect('#3b1f20a4',x,168,2,59)
      shelf(157)
      if(type===Tile.Coffee) {
        rect(ink,20,131,56,26)
        rect('#c62118',23,128,50,13)
        for(let i=0;i<5;i++){
          ellipse(paper,35+11*i,149,3,6)
          rect('#d8b990',142+15*i,143,13,13)
          ellipse('#5f2e1c',149+15*i,143,6,2)
        }
      } else {
        rect(ink,47,130,43,25)
        rect('#3f7878',49,132,39,21)
        round(gold,175,155,9)
      }
    } else if(type===Tile.Bread || type===Tile.Fruit || type===Tile.Fish){
      const basket=['#a5282c','#eb7621','#7d9535','#ffbd30','#b33555','#3b7846']
      const fish=type===Tile.Fish,bread=type===Tile.Bread
      for(const [j,y] of [102,152,202].entries()){
        for(let i=0;i<4;i++) {
          const a=i*61+9
          rect(bread?'#583018':fish?'#aac9cb':'#633920',a,y-26,57,27)
          if (fish) {
            for(let k=0;k<3;k++){
              const px=a+27,py=y-6-k*9
              ellipse('#446979',px,py,18,5,-.08)
              ellipse('#cde4d5',px,py-2,18,3,-.08)
              round('#11202d',px-13,py-1,1.6)
              triangle('#d96947',px+13,py,px+26,py-7,px+26,py+5)
            }
          } else if(bread) {
            for(let k=0;k<5;k++){
              const px=a+6+11*k
              ellipse('#d57b26',px,y-14,6,21,.25)
              for(let n=0;n<3;n++) ellipse('#ffce72',px+3-n*2,y-25+n*9,4.6,2,.23)
            }
          } else {
            for(let k=0;k<40;k++){
              const px=a+4+rng()*49,py=y-7-rng()*26
              round(basket[(i+2*j)%6],px,py,4.9)
              round('#fff6ba99',px-2,py-2,1.4)
            }
          }
          rect('#c18a57',a,y-5,58,5)
          rect(paper,a+23,y-9,19,9)
          text((3+i+j)+',90',ink,a+32,y-4,6,16)
        }
        shelf(y)
      }
    } else if(type===Tile.Florist) {
      for(let j=0;j<2;j++){
        const y=136+71*j
        for(let i=0;i<8;i++){
          const a=21+i*31
          rect('#8b402d',a-11,y-21,22,21)
          rect('#d68b5a',a-13,y-22,26,6)
          for(let k=0;k<20;k++){
            const x=a+(rng()-.5)*32,py=y-17-rng()*39
            ellipse('#417539',x,py,4,10,(x-a)*.07)
            if(k%3===0)round([paper,'#f75868',gold,'#ed4382'][(i+j)%4],x,py-4,4.5)
          }
        }
        shelf(y)
      }
    } else {
      const goods=type===Tile.Bookshop ? [gold,vermilion,'#896443','#baab78','#38796d','#6f8087']
        : [paper,'#80c8bb','#effcfd','#83acdb','#bfdbd2']
      for (const y of [91,131,171,211]){
        for(let x=12;x<238;){
          const w=3+rng()*8,h=14+rng()*16
          rect(goods[Math.floor(rng()*goods.length)],x,y-h,w,h)
          rect('#e6eeee9e',x,y-h+2,w,3)
          rect('#404c5689',x,y-6,w,1.6)
          x+=w+1
        }
        shelf(y)
      }
    }
    rect('#8fcae11f',0,0,256,221)
    triangle('#d7e6fa17',13,0,64,0,4,232)
    triangle('#ffefd922',209,11,241,11,167,195)
    for(const x of [4,130,249]){
      rect('#172831',x-3,0,8,256)
      rect('#e9e6c89f',x+4,0,1.5,256)
    }
    rect('#162027',0,223,256,33)
    rect(ink,0,42,256,4)
    rect(cold?'#204e68':'#702b23',34,218,188,34)
    text(signage[type-Tile.Coffee],paper,128,236,26,175)
    spots(170,'#dee9a717',1.2,9)
  })


  for(const tile of [Tile.Ipe,Tile.Bougainvillea]) paint(tile,null,()=>{
    const flower = tile===Tile.Ipe?['#fabb26','#e9a017','#ffde57','#fff09b']
      :['#d12053','#a72150','#f34b66','#ff997a']
    for(let i=0;i<84;i++){
      const a=rng()*TAU,r=Math.sqrt(rng())
      const x=128+Math.cos(a)*r*104,y=125+Math.sin(a)*r*85
      stroke('#563920',2,128,190,x,y)
      for(let j=0;j<21;j++){
        const t=rng()*TAU,v=21*rng()
        ellipse(['#255934','#40783c','#608a38','#8fa457'][j%4],
          x+v*Math.cos(t),y+v*Math.sin(t),4,9,t)
      }
      if(rng()<(tile===Tile.Ipe?.72:.51)) {
        for(let j=0;j<23;j++) {
          const t=rng()*TAU,v=18*rng()
          const px=x+v*Math.cos(t),py=y+v*Math.sin(t)
          ellipse(flower[j%4],px,py,5,3,t)
          if(j%5===0) round('#fff1cb',px,py,1)
        }
      }
    }
  })
  paint(Tile.Bromeliad,null,()=>{
    for(let i=0;i<27;i++){
      const a=i*2.4,h=69+rng()*117
      const u=128+Math.sin(a)*117,v=223-h+Math.abs(u-128)*.74
      const w=8+rng()*14,x=(u+128)*.5,y=(v+231)*.5-30
      triangle('#32663d',128,245,x-w,y,u,v)
      triangle(['#629438','#799632','#acc155'][i%3],128,245,x+w,y,u,v)
      stroke('#b7be69',1,128,243,u,v)
    }
    for(const x of [83,127,181]){
      const y=x===127?16:70
      stroke('#a4be47',3,130,204,x,y)
      for(let i=0;i<13;i++)ellipse(i<4?gold:vermilion,x+Math.sin(i)*7,y+i*4,5,8,i*.69)
    }
  })
  paint(Tile.Bark,'#987b5e',()=>{
    for(let j=0;j<28;j++){
      const y=j*9.5
      for(let i=0;i<128;i++) {
        const x=i*2,t=Math.sin(i*TAU/128+j)*1.74+.57*Math.sin(i*TAU/16+.38*j)
        rect(['#c4a97e','#b39977','#baa17f','#c2a586'][j%4],x,y+1+t,2.2,9)
        rect('#735438',x,y+t,2.2,.98)
        rect('#f4d697',x,y+1+t,2.2,.64)
      }
    }
    spots(2700,'#50352373',1.6,10)
    spots(1000,'#f2e4b53a',1,3)
  })
  paint(Tile.Leaves,null,()=>{
    for(let i=0;i<22;i++){
      const x=rng()*203+24,y=rng()*202+23,t=rng()*TAU
      ellipse('#55372283',x+2,y+2,4,8.3,t)
      ellipse(['#cc7e21','#b4602e','#796631','#f4b348'][i%4],x,y,3.7,8,t)
      stroke('#7c5134',1.2,x-7*Math.sin(t),y+7*Math.cos(t),x+7*Math.sin(t),y-7*Math.cos(t))
    }
  })
  paint(Tile.Pennants,null,()=>{
    for(let i=0;i<4;i++){
      const x=i*64
      const tone=['#ffc339','#d54938','#25989e','#f0e2ac'][i]
      rect(tone,x+4,5,57,140)
      triangle(tone,x+4,144,x+61,144,x+4,250)
      triangle(tone,x+4,144,x+61,144,x+61,250)
      rect('#00000042',x+4,14,57,14)
      rect('#fff3be',x+4,35,57,6)
    }
    rect('#362f29',0,0,256,9)
  })
  paint(Tile.Wreath,null,()=>{
    for(let i=0;i<170;i++){
      const a=rng()*TAU,r=72+rng()*41
      ellipse(i%2?'#446839':'#809444',128+Math.cos(a)*r,128+Math.sin(a)*r,5,11,a)
      if(i%5===0)round(i%3?vermilion:gold,128+Math.cos(a)*r,128+Math.sin(a)*r,6)
    }
  })
  paint(Tile.Notices,'#bd8c5a',()=>{
    for(let i=0;i<9;i++){
      c.save()
      c.translate(43+i%3*85,43+Math.floor(i/3)*86)
      c.rotate((rng()-.5)*.24)
      rect('#25282c',-34,-38,72,80)
      rect([paper,'#f5e9aa','#a2cfca'][i%3],-36,-40,72,80)
      const headline=['FEIRA','SHOW','OFICINA','SAMBA','SARAU','CINE','FORRÓ','DISCOS','BAILE'][i]
      text(headline,ink,0,-26,14,61)
      round([vermilion,'#177673',gold][i%3],0,0,16)
      text('PORTO ÂMBAR',ink,0,25,7,61)
      round('#622e21',0,-35,2)
      c.restore()
    }
    spots(540,'#5535263d',1,9)
  })
  paint(Tile.Compass,null,()=>{
    for(let i=0;i<96;i++){
      const a=i/96*TAU,x=Math.sin(a),y=-Math.cos(a)
      stroke(i%4?paper:'#c88039',3,128+103*x,128+103*y,128+116*x,128+116*y)
      if(i%12===0){
        const reach=i%24?62:99
        for(const side of [-1,1])
          triangle(side>0?'#177372':paper,128,128,128+x*reach,128+y*reach,
            128-y*side*17+x*17,128+x*side*17+y*17)
      }
    }
    round(vermilion,128,128,11)
    round(gold,128,128,7)
    c.globalCompositeOperation='destination-out'
    spots(1220,'#000',2.5,2)
  })
  paint(Tile.Oil,null,()=>{
    for(let i=0;i<210;i++){
      const a=rng()*TAU,r=rng()**1.7
      const x=121+Math.sin(a)*r*117,y=122+Math.cos(a)*r*88
      ellipse(i%3?'#8a7056':'#997d59',x,y,1+11*rng(),1+6*rng(),-.3)
    }
    for(let i=0;i<90;i++) round('#675a44',rng()*221+16,rng()*217+16,1+rng()*2.5)
  })
  paint(Tile.FlightDeck,'#444342',()=>{
    rect('#bbb5ae',2,1,252,254)
    rect('#938d80',6,5,244,246)
    for(let j=0;j<23;j++){
      for(let i=0;i<14;i++){
        ellipse('#d4c9b7',8+i*18,8+j*11,7,2,(i+j)%2?.72:-.72)
      }
    }
    for(const x of [15,242]) for(const y of [16,126,239]){
      round('#584535',x,y,6.5)
      round('#cbc4b2',x,y,4)
      rect('#594e43',x-1,y-3,2,6)
    }
    spots(2700,'#70492040',3,2)
  })


  paint(Tile.Service,null,()=>{
    text('L • 01','#fff0b7',128,110,145,217)
    for(const y of [24,211]) rect('#ffbf31',15,y,226,10)
    text('G R Á F I C A',paper,128,188,26,211)
    c.globalCompositeOperation='destination-out'
    spots(1150,'#000',3,4)
  })
  paint(Tile.Poster,'#e9d390',()=>{
    round('#df522f',128,109,101)
    round('#fcc442',128,105,80)
    for(let j=0;j<5;j++){
      const y=j*12+125
      triangle(j%2?'#086469':ink,-25,y,271,y-42,194,203)
    }
    rect(ink,0,153,256,103)
    text('FESTA',paper,128,180,48,201)
    text('DO PORTO',gold,128,225,38,201)
    spots(1000,'#51362838',2,4)
  })
  paint(Tile.Mural,'#196867',()=>{
    for(let j=0;j<10;j++){
      const a=j*TAU/10
      stroke('#58b39f',18,128,119,128+256*Math.cos(a),119+256*Math.sin(a))
    }
    round(gold,130,114,89)
    triangle(ink,120,44,179,124,130,124)
    triangle(paper,115,62,70,124,119,125)
    triangle('#ad4222',52,134,210,134,134,194)
    for(let j=0;j<9;j++){
      c.beginPath()
      for(let x=-3;x<=259;x++)c.lineTo(x,153+16*j+8*Math.cos(.045*x+j*.6))
      c.strokeStyle=[paper,'#173951','#358287'][j%3]
      c.lineWidth=20
      c.stroke()
    }
    spots(2100,'#523b2a46',3,4)
  })
  paint(Tile.Rust,null,()=>{
    for(let i=0;i<170;i++) {
      const x=126+(rng()-.5)*149
      rect(i%3?'#804e36':'#623b28',x,13+rng()*39,1+rng()*6,8+rng()*rng()*170)
    }
    c.globalCompositeOperation='destination-out'
    spots(1800,'#000',3,9)
  })
  paint(Tile.Rosette,'#237070',()=>{
    for(let i=0;i<12;i++){
      const a=i*TAU/12
      ellipse(i%2?paper:gold,128+Math.sin(a)*71,128+Math.cos(a)*71,14,47,-a)
    }
    round('#fb733f',128,128,36)
    round(paper,128,128,22)
  })

}
